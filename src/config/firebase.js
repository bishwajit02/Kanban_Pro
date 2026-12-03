// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
// import { getAnalytics } from "firebase/analytics";
import { connectAuthEmulator, getAuth, GoogleAuthProvider } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Sign-in popups must use an auth domain on the same site as the app, or
// browsers that partition third-party storage break the flow. Firebase Hosting
// serves the /__/auth handler on every domain it hosts, so on those domains we
// use the current host; anywhere else (localhost) we fall back to the default.
const HOSTED_DOMAINS = ["pinstack.xyz", "www.pinstack.xyz", "kanban-pro-f2f77.web.app", "kanban-pro-f2f77.firebaseapp.com"];
const authDomain =
  typeof window !== "undefined" && HOSTED_DOMAINS.includes(window.location.hostname)
    ? window.location.hostname
    : "kanban-pro-f2f77.firebaseapp.com";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyACThF7GvDmucelqKnscPK7gFkRar_zWvA",
  authDomain,
  projectId: "kanban-pro-f2f77",
  storageBucket: "kanban-pro-f2f77.firebasestorage.app",
  messagingSenderId: "4723102804",
  appId: "1:4723102804:web:5ef173feb145782ed889c1",
  measurementId: "G-68TXPH0255",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
// const analytics = getAnalytics(app); // Remove unused analytics

// Initialize Firebase Auth
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Initialize Firestore
export const db = getFirestore(app);

// Local development against the Firebase emulators: `npm run dev:emulators`.
if (import.meta.env.VITE_FIREBASE_EMULATORS === "true") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
