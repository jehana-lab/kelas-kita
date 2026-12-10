import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore"; // 1. Tambahkan baris ini

const firebaseConfig = {
  apiKey: "AIzaSyAQQfhPNvGqgsssZ0cUvlM5uTyL6x3HjWU",
  authDomain: "kelaskita-5d04b.firebaseapp.com",
  projectId: "kelaskita-5d04b",
  storageBucket: "kelaskita-5d04b.firebasestorage.app",
  messagingSenderId: "848931468915",
  appId: "1:848931468915:web:81fb83c44ccb01a7781c06"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// 2. Tambahkan baris ini di paling bawah
export const db = getFirestore(app);