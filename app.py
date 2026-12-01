
from flask import Flask, request, redirect, session
import sqlite3
import html
from datetime import datetime
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)
app.secret_key = "creatorconnect-local-secret-change-this"

def database():
    return sqlite3.connect("creatorconnect.db")

def setup():
    db = database()
    db.execute("""CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL
    )""")
    db.execute("""CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sender TEXT NOT NULL,
        receiver TEXT NOT NULL,
        message TEXT NOT NULL
    )""")
    db.commit()
    db.close()

setup()

STYLE = """
<style>
*{box-sizing:border-box}
body{
 margin:0;background:#080d18;color:white;
 font-family:Arial,sans-serif;
}
header{
 height:65px;padding:18px 5%;
 display:flex;justify-content:space-between;
 align-items:center;background:#101827;
 border-bottom:1px solid #263449;
}
.logo{font-size:22px;font-weight:bold;color:#7e9cff}
a{color:#8ca7ff;text-decoration:none}
.container{max-width:750px;margin:30px auto;padding:12px}
.card{
 background:#111b2b;border:1px solid #263449;
 border-radius:18px;padding:22px;
}
h1,h2{margin-top:5px}
p{color:#aab7ca;line-height:1.5}
input,textarea{
 width:100%;padding:15px;margin:9px 0;
 background:#0b1422;border:1px solid #31425c;
 border-radius:12px;color:white;font-size:16px;
}
button{
 background:#187d65;color:white;border:0;
 padding:14px 20px;border-radius:12px;
 font-weight:bold;cursor:pointer;
}
.full{width:100%;margin-top:10px}
.search{margin-top:18px}
.chat-list{
 display:flex;align-items:center;gap:14px;
 padding:15px 8px;border-bottom:1px solid #263449;
 color:white;
}
.avatar{
 width:48px;height:48px;min-width:48px;
 border-radius:50%;background:linear-gradient(135deg,#744cff,#159d9a);
 display:flex;align-items:center;justify-content:center;
 font-size:20px;font-weight:bold;
}
.chat-info{flex:1;min-width:0}
.chat-info strong{display:block;margin-bottom:6px}
.preview{
 color:#91a0b6;font-size:13px;
 white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}
.time{font-size:11px;color:#91a0b6}
.chat-top{
 padding:14px;background:#111b2b;
 display:flex;align-items:center;gap:12px;
 border-radius:14px;
}
.chat-box{
 height:55vh;min-height:300px;overflow-y:auto;
 padding:15px;background:#080f1b;
 border-radius:14px;margin:15px 0;
}
.message{
 max-width:82%;width:fit-content;
 padding:11px 14px;margin:9px 0;
 border-radius:14px;background:#202e43;
 overflow-wrap:anywhere;
}
.mine{
 margin-left:auto;background:#087d60;
}
.message small{display:block;color:#d2e4df;font-size:10px;margin-top:6px}
.composer{display:flex;gap:8px;align-items:center}
.composer textarea{flex:1;resize:none}
.composer button{margin:0}
.empty{text-align:center;padding:35px 10px}
@media(max-width:600px){
 .container{margin:12px auto;padding:8px}
 .card{padding:16px}
 header{padding:15px}
}
</style>
"""

def page(content):
    return """<!DOCTYPE html><html><head>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>CreatorConnect</title>""" + STYLE + """
    </head><body>
    <header>
    <div class="logo">✦ CreatorConnect</div>
    <a href="/users">Chats</a>
    </header><div class="container">""" + content + """
    </div></body></html>"""

@app.route("/")
def home():
    return page("""
    <div class="card empty">
    <h1>Welcome to CreatorConnect ✨</h1>
    <p>Your world. Your creators. Your conversations.</p>
    <a href="/register"><button class="full">Create Account</button></a>
    <a href="/login"><button class="full">Log In</button></a>
    </div>
    """)

@app.route("/register", methods=["GET","POST"])
def register():
    error = ""
    if request.method == "POST":
        email = request.form.get("email","").strip().lower()
        password = request.form.get("password","")
        if not email or len(password) < 6:
            error = "Enter an email and a password of at least 6 characters."
        else:
            db = database()
            try:
                db.execute(
                    "INSERT INTO users (email,password) VALUES (?,?)",
                    (email,generate_password_hash(password))
                )
                db.commit()
                session["email"] = email
                db.close()
                return redirect("/users")
            except sqlite3.IntegrityError:
                error = "This email already has an account."
            db.close()

    return page("""
    <div class="card">
    <h1>Create Account</h1>
    <p>Join the creator community.</p>
    <p style="color:#ff9999">""" + html.escape(error) + """</p>
    <form method="POST">
    <input name="email" type="email" placeholder="Email address" required>
    <input name="password" type="password" placeholder="Create password" required>
    <button class="full">Register</button>
    </form><p>Already registered? <a href="/login">Log in</a></p>
    </div>
    """)

@app.route("/login", methods=["GET","POST"])
def login():
    error = ""
    if request.method == "POST":
        email = request.form.get("email","").strip().lower()
        password = request.form.get("password","")
        db = database()
        user = db.execute(
            "SELECT password FROM users WHERE email=?",(email,)
        ).fetchone()
        db.close()
        if user and check_password_hash(user[0],password):
            session["email"] = email
            return redirect("/users")
        error = "Incorrect email or password."

    return page("""
    <div class="card">
    <h1>Welcome Back</h1>
    <p>Log in to your account.</p>
    <p style="color:#ff9999">""" + html.escape(error) + """</p>
    <form method="POST">
    <input name="email" type="email" placeholder="Email address" required>
    <input name="password" type="password" placeholder="Password" required>
    <button class="full">Log In</button>
    </form><p>New here? <a href="/register">Create account</a></p>
    </div>
    """)

@app.route("/users")
def users():
    if "email" not in session:
        return redirect("/login")

    me = session["email"]
    search = request.args.get("q","").strip()

    db = database()
    if search:
        creators = db.execute(
            "SELECT id,email FROM users WHERE email != ? AND email LIKE ?",
            (me,"%" + search + "%")
        ).fetchall()
    else:
        creators = db.execute(
            "SELECT id,email FROM users WHERE email != ? ORDER BY email",
            (me,)
        ).fetchall()

    content = """
    <div class="card">
    <h1>💬 Chats</h1>
    <p>Your creator conversations</p>
    <form method="GET">
    <input class="search" name="q" placeholder="🔍 Search creators..."
    value='""" + html.escape(search, quote=True) + """'>
    </form>
    """

    if not creators:
        content += """
        <div class="empty">
        <h2>👥 No creators found</h2>
        <p>Try another search or invite a creator to join.</p>
        </div>
        """

    for creator_id,email in creators:
        last = db.execute("""
            SELECT sender,message,id FROM messages
            WHERE (sender=? AND receiver=?)
            OR (sender=? AND receiver=?)
            ORDER BY id DESC LIMIT 1
        """,(me,email,email,me)).fetchone()

        preview = "Start a conversation"
        time = ""
        if last:
            preview = ("You: " if last[0] == me else "") + last[1]
            preview = html.escape(preview[:65])
            time = "Recent"

        avatar = html.escape(email[0].upper())
        content += f"""
        <a class="chat-list" href="/message/{creator_id}">
        <div class="avatar">{avatar}</div>
        <div class="chat-info">
        <strong>{html.escape(email)}</strong>
        <div class="preview">{preview}</div>
        </div>
        <div class="time">{time}</div>
        </a>
        """

    db.close()
    content += """
    <p style="margin-top:25px"><a href="/logout">Log out</a></p>
    </div>
    """
    return page(content)

@app.route("/message/<int:user_id>",methods=["GET","POST"])
def message(user_id):
    if "email" not in session:
        return redirect("/login")

    me = session["email"]
    db = database()
    other = db.execute(
        "SELECT email FROM users WHERE id=?",(user_id,)
    ).fetchone()

    if not other or other[0] == me:
        db.close()
        return redirect("/users")

    them = other[0]

    if request.method == "POST":
        msg = request.form.get("message","").strip()
        if msg and len(msg) <= 2000:
            db.execute(
                "INSERT INTO messages (sender,receiver,message) VALUES (?,?,?)",
                (me,them,msg)
            )
            db.commit()
        db.close()
        return redirect(f"/message/{user_id}")

    messages = db.execute("""
        SELECT sender,message,id FROM messages
        WHERE (sender=? AND receiver=?)
        OR (sender=? AND receiver=?)
        ORDER BY id
    """,(me,them,them,me)).fetchall()
    db.close()

    content = f"""
    <div class="card">
    <div class="chat-top">
    <div class="avatar">{html.escape(them[0].upper())}</div>
    <div><strong>{html.escape(them)}</strong>
    <div class="small">CreatorConnect</div></div>
    <a style="margin-left:auto" href="/users">Chats</a>
    </div>
    <div class="chat-box" id="chat">
    """

    if not messages:
        content += '<div class="empty"><h2>Say hello 👋</h2><p>Your conversation starts here.</p></div>'

    for sender,msg,msg_id in messages:
        css = "message mine" if sender == me else "message"
        content += f"""
        <div class="{css}">
        {html.escape(msg)}
        <small>{'You' if sender == me else html.escape(sender)}</small>
        </div>
        """

    content += f"""
    </div>
    <form method="POST" class="composer">
    <textarea name="message" rows="2" maxlength="2000"
    placeholder="Message..." required></textarea>
    <button type="submit">➤</button>
    </form>
    </div>
    <script>
    const chat=document.getElementById("chat");
    chat.scrollTop=chat.scrollHeight;
    setTimeout(()=>location.reload(),10000);
    </script>
    """
    return page(content)

@app.route("/logout")
def logout():
    session.clear()
    return redirect("/")

if __name__ == "__main__":
    setup()
    app.run(host="127.0.0.1",port=5000,debug=False)
