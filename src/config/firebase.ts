import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "AIzaSyCBijhzCSE7B65glXbfJ2DoX2EWoM5iEQ4",
  authDomain: "fidget-tax.firebaseapp.com",
  projectId: "fidget-tax",
  storageBucket: "fidget-tax.firebasestorage.app",
  messagingSenderId: "302156072667",
  appId: "1:302156072667:web:5653f045e0262277022efe",
  measurementId: "G-WJE4LXHP3T"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Auth with AsyncStorage persistence
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});

// Initialize other Firebase services
export const db = getFirestore(app);
export const functions = getFunctions(app);

export default app;
