import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

// Replace with your Firebase Web config
const firebaseConfig = {
  apiKey: "AIzaSyDju_RleNoS6l0IZMxfTsSJH-s5XnYc114",
  authDomain: "smart-classroom-f5a01.firebaseapp.com",
  databaseURL: "https://smart-classroom-f5a01-default-rtdb.asia-southeast1.firebasedatabase.app/",
  projectId: "smart-classroom-f5a01",
  storageBucket: "smart-classroom-f5a01.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);