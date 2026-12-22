// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBokJQbUItAXrHjOuh-AuV-H5CmOya5Dzk",
  authDomain: "ja-comercial-0.firebaseapp.com",
  projectId: "ja-comercial-0",
  storageBucket: "ja-comercial-0.firebasestorage.app",
  messagingSenderId: "819882713559",
  appId: "1:819882713559:web:56bf985c458f783c4feb92",
  measurementId: "G-S3H79HEQ8Q"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
