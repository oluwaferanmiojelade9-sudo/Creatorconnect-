import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyB3yX5iAc8BRRmu2jFRwQXf3rZ4vyWZdAM",
  authDomain: "creatorconnect-89a28.firebaseapp.com",
  databaseURL: "https://creatorconnect-89a28-default-rtdb.firebaseio.com",
  projectId: "creatorconnect-89a28",
  storageBucket: "creatorconnect-89a28.firebasestorage.app",
  messagingSenderId: "1077984129402",
  appId: "1:1077984129402:web:669a72820cfaa81b41e6c3"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getDatabase(app);
