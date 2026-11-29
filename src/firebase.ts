import { initializeApp } from "firebase/app";
import {getFirestore} from "firebase/firestore";
const firebaseConfig = {
    apiKey: "AIzaSyAt00cgMrNRJwdShYGhpipwlHKKcF_D1LE",
    authDomain: "ministock-examen.firebaseapp.com",
    projectId: "ministock-examen",
    storageBucket: "ministock-examen.firebasestorage.app",
    messagingSenderId: "23935088068",
    appId: "1:23935088068:web:530ed4294351e979bea091"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

const db = getFirestore(app);

export{db};