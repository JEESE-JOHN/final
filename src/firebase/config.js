import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  // Replace with your Firebase configuration
  apiKey: "AIzaSyAYswr-tm6k9Q-mIt2dasS2J3WncUtmkTU",
  authDomain: "lofo-c5a51.firebaseapp.com",
  projectId: "lofo-c5a51",
  storageBucket: "lofo-c5a51.firebasestorage.app",
  messagingSenderId: "4524755673",
  appId: "1:4524755673:web:e03acb7c42bbb1b7c0ccc8"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
