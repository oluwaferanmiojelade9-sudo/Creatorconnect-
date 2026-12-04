import {
  ref,get,set,update,push,remove,onValue,onChildAdded
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";

export function setupCalls({db,getUser,getPeer,openChat,profiles}) {
  const $ = id => document.getElementById(id);

  let pc = null;
  let localStream = null;
  let activeCallId = null;
  let pendingCallId = null;
  let callRole = "";
  let callType = "voice";
  let stops = [];
  let incomingStop = null;
  let queuedCandidates = [];
  let remoteReady = false;
  let seenIncoming = new Set();

  const callStatus = $("callStatus");

  function status(message) {
    callStatus.textContent = message;
  }

  function stopListeners() {
    stops.forEach(stop => stop());
    stops = [];
  }

  function closeMedia() {
    if (pc) {
      pc.close();
      pc = null;
    }

    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
      localStream = null;
    }

    $("localVideo").srcObject = null;
    $("remoteVideo").srcObject = null;
    $("callVideos").style.display = "none";
    $("muteCallBtn").style.display = "none";
    $("cameraCallBtn").style.display = "none";
    $("endCallBtn").style.display = "none";
    $("incomingCall").style.display = "none";
    $("voiceCallBtn").style.display = "inline-block";
    $("videoCallBtn").style.display = "inline-block";
    remoteReady = false;
    queuedCandidates = [];
  }

  function cleanup(message) {
    stopListeners();
    closeMedia();
    activeCallId = null;
    pendingCallId = null;
    status(message || "Call ended.");
  }

  async function finishCall(state) {
    const id = activeCallId || pendingCallId;
    if (!id) return;

    const callRef = ref(db,"calls/"+id);

    try {
      await update(callRef,{
        status:state,
        endedAt:Date.now()
      });

      const call = (await get(callRef)).val();
      if (call?.callee) {
        await remove(ref(db,"incomingCalls/"+call.callee+"/"+id));
      }
    } catch(error) {
      status("Call error: "+error.message);
    }

    cleanup(state === "rejected" ? "Call rejected." : "Call ended.");
  }

  async function addRemoteCandidate(candidate) {
    if (!pc) return;

    if (!remoteReady) {
      queuedCandidates.push(candidate);
      return;
    }

    try {
      await pc.addIceCandidate(candidate);
    } catch(error) {
      console.error("ICE candidate error:",error);
    }
  }

  async function flushCandidates() {
    remoteReady = true;

    for (const candidate of queuedCandidates) {
      try {
        await pc.addIceCandidate(candidate);
      } catch(error) {
        console.error(error);
      }
    }

    queuedCandidates = [];
  }

  async function preparePeer(id,role,type,call) {
    activeCallId = id;
    callRole = role;
    callType = type;
    remoteReady = false;
    queuedCandidates = [];

    pc = new RTCPeerConnection({
      iceServers:[
        {urls:"stun:stun.l.google.com:19302"},
        {urls:"stun:stun1.l.google.com:19302"}
      ]
    });

    localStream = await navigator.mediaDevices.getUserMedia({
      audio:true,
      video:type === "video"
    });

    localStream.getTracks().forEach(track=>{
      pc.addTrack(track,localStream);
    });

    $("localVideo").srcObject = localStream;
    $("callVideos").style.display = type === "video" ? "block" : "none";
    $("muteCallBtn").style.display = "inline-block";
    $("cameraCallBtn").style.display = type === "video" ? "inline-block" : "none";
    $("endCallBtn").style.display = "inline-block";
    $("voiceCallBtn").style.display = "none";
    $("videoCallBtn").style.display = "none";

    pc.ontrack = event => {
      $("remoteVideo").srcObject = event.streams[0];
    };

    const ownCandidates = role === "caller" ? "callerCandidates" : "calleeCandidates";
    const otherCandidates = role === "caller" ? "calleeCandidates" : "callerCandidates";

    pc.onicecandidate = event => {
      if (event.candidate) {
        push(ref(db,"calls/"+id+"/"+ownCandidates),event.candidate.toJSON())
          .catch(error=>status("Connection error: "+error.message));
      }
    };

    stops.push(onChildAdded(
      ref(db,"calls/"+id+"/"+otherCandidates),
      snapshot=>addRemoteCandidate(snapshot.val())
    ));

    stops.push(onValue(ref(db,"calls/"+id),async snapshot=>{
      const data = snapshot.val();
      if (!data) return;

      if (data.status === "ended" || data.status === "rejected") {
        cleanup(data.status === "rejected" ? "Call rejected." : "Call ended.");
        return;
      }

      if (role === "caller" && data.answer && !pc.remoteDescription) {
        try {
          await pc.setRemoteDescription(data.answer);
          await flushCandidates();
          status("Connected.");
        } catch(error) {
          status("Connection error: "+error.message);
        }
      }
    }));
  }

  async function startCall(type) {
    const user = getUser();
    const peer = getPeer();

    if (!user || !peer || activeCallId) {
      status("Open a creator's chat before calling.");
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      status("Microphone and camera need a secure HTTPS page.");
      return;
    }

    try {
      status("Starting call...");

      const callRef = push(ref(db,"calls"));
      const id = callRef.key;

      const call = {
        caller:user.uid,
        callee:peer,
        type,
        status:"ringing",
        createdAt:Date.now()
      };

      await set(callRef,call);
      await preparePeer(id,"caller",type,call);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      await update(callRef,{
        offer:{
          type:offer.type,
          sdp:offer.sdp
        }
      });

      await set(ref(db,"incomingCalls/"+peer+"/"+id),true);
      status("Calling... waiting for answer.");
    } catch(error) {
      status("Could not start call: "+error.message);
      if (activeCallId) await finishCall("ended");
      else cleanup("Call not started.");
    }
  }

  async function acceptCall() {
    const id = pendingCallId;
    if (!id) return;

    try {
      const callRef = ref(db,"calls/"+id);
      const snapshot = await get(callRef);
      const call = snapshot.val();

      if (!call || call.status !== "ringing") {
        cleanup("This call is no longer available.");
        return;
      }

      $("incomingCall").style.display = "none";
      status("Connecting...");

      await preparePeer(id,"callee",call.type,call);
      await pc.setRemoteDescription(call.offer);
      await flushCandidates();

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      await update(callRef,{
        answer:{
          type:answer.type,
          sdp:answer.sdp
        },
        status:"accepted"
      });

      await remove(ref(db,"incomingCalls/"+getUser().uid+"/"+id));
      pendingCallId = null;
      status("Call connected.");
    } catch(error) {
      status("Could not accept call: "+error.message);
      await finishCall("ended");
    }
  }

  async function rejectCall() {
    const id = pendingCallId;
    if (!id) return;

    try {
      const callRef = ref(db,"calls/"+id);
      await update(callRef,{status:"rejected",endedAt:Date.now()});
      await remove(ref(db,"incomingCalls/"+getUser().uid+"/"+id));
    } catch(error) {
      status("Could not reject call: "+error.message);
    }

    cleanup("Call rejected.");
  }

  $("voiceCallBtn").onclick = () => startCall("voice");
  $("videoCallBtn").onclick = () => startCall("video");
  $("acceptCallBtn").onclick = acceptCall;
  $("rejectCallBtn").onclick = rejectCall;
  $("endCallBtn").onclick = () => finishCall("ended");

  $("muteCallBtn").onclick = () => {
    if (!localStream) return;
    const track = localStream.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    $("muteCallBtn").textContent = track.enabled ? "Mute microphone" : "Unmute microphone";
  };

  $("cameraCallBtn").onclick = () => {
    if (!localStream) return;
    const track = localStream.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    $("cameraCallBtn").textContent = track.enabled ? "Turn camera off" : "Turn camera on";
  };

  incomingStop = onValue(ref(db,"incomingCalls/"+getUser().uid),async snapshot=>{
    const entries = snapshot.val() || {};

    for (const id of Object.keys(entries)) {
      if (seenIncoming.has(id) || activeCallId || pendingCallId) continue;

      seenIncoming.add(id);

      try {
        const callSnapshot = await get(ref(db,"calls/"+id));
        const call = callSnapshot.val();

        if (!call || call.status !== "ringing" || call.callee !== getUser().uid) {
          continue;
        }

        const callerUid = call.caller;
        const name = profiles()?.[callerUid]?.displayName || "Creator";
        const chatId = [getUser().uid,callerUid].sort().join("_");

        await openChat(callerUid,name,chatId);

        pendingCallId = id;
        $("incomingCallText").textContent =
          name+" is calling you ("+call.type+").";
        $("incomingCall").style.display = "block";
        status("Incoming call...");
      } catch(error) {
        status("Incoming call error: "+error.message);
      }
    }
  });
}
