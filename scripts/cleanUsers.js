import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, deleteDoc, doc } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "demo",
  authDomain: "demo.firebaseapp.com",
  projectId: "antigravity-shift-manager",
  storageBucket: "demo.appspot.com",
  messagingSenderId: "123",
  appId: "123"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function run() {
  const q = await getDocs(collection(db, "employees"));
  q.forEach(async (d) => {
    const data = d.data();
    if (data.name !== 'אוריה איביי' && data.name !== "אוריה (מנכ\"ל)") {
      console.log('Deleting', data.name);
      await deleteDoc(doc(db, "employees", d.id));
    }
  });
  console.log('Done');
}
run();
