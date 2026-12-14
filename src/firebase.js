// מייבאים את הפונקציה שמאתחלת חיבור לאפליקציית פיירבייס
import { initializeApp } from "firebase/app";
// מייבאים את הפונקציה שמפעילה את שירות ההתחברות והמשתמשים של פיירבייס
import { getAuth } from "firebase/auth";
// מייבאים את הפונקציה שמפעילה את מסד הנתונים Firestore
import { getFirestore } from "firebase/firestore";

// מגדירים את אובייקט ההגדרות והמפתחות לחיבור לפרויקט פיירבייס שלנו
const firebaseConfig = {
  // מפתח ה-API של פרויקט הפיירבייס
  apiKey: "AIzaSyC2vet_eY1b-wLZbTjfgNqf1Y-R9KjdLis",
  // הדומיין שמשמש לתהליכי אימות והתחברות
  authDomain: "agent4u-8ed77.firebaseapp.com",
  // המזהה הייחודי של הפרויקט בפיירבייס
  projectId: "agent4u-8ed77",
  // כתובת האחסון של הקבצים בענן
  storageBucket: "agent4u-8ed77.firebasestorage.app",
  // מזהה השולח לשירות הודעות והתראות
  messagingSenderId: "584388814011",
  // המזהה הייחודי של אפליקציית הווב הזו
  appId: "1:584388814011:web:cc8571969f11323411b59e"
};

// מאתחלים את החיבור לפיירבייס עם ההגדרות שהגדרנו למעלה
const app = initializeApp(firebaseConfig);

// מייצאים את שירות האימות כדי שנוכל להתחבר ולהתנתק מכל מקום בקוד
export const auth = getAuth(app);
// מייצאים את החיבור למסד הנתונים כדי לשמור ולקרוא מידע מהענן
export const db = getFirestore(app);
