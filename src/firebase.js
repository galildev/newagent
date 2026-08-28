import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyC2vet_eY1b-wLZbTjfgNqf1Y-R9KjdLis",
  authDomain: "agent4u-8ed77.firebaseapp.com",
  projectId: "agent4u-8ed77",
  storageBucket: "agent4u-8ed77.firebasestorage.app",
  messagingSenderId: "584388814011",
  appId: "1:584388814011:web:cc8571969f11323411b59e"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
export const auth = getAuth(app);
export const db = getFirestore(app);
