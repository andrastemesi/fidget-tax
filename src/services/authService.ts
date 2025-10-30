import { signInAnonymously, User as FirebaseUser } from 'firebase/auth';
import { doc, setDoc, getDoc, getDocFromServer, updateDoc, serverTimestamp, collection, query, where, getDocs, limit } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { User } from '../types';
import { generateUsername } from '../utils/usernameGenerator';

const MAX_USERNAME_RETRIES = 10;

// Simple fallback username combinations
const FALLBACK_ADJECTIVES = ['Lucky', 'Happy', 'Cool', 'Quick', 'Brave', 'Smart', 'Bold', 'Swift'];
const FALLBACK_NOUNS = ['User', 'Player', 'Tapper', 'Prof', 'Ace', 'Star', 'Hero', 'Champ'];

/**
 * Check if a username already exists in Firestore
 */
async function usernameExists(username: string): Promise<boolean> {
  const usersRef = collection(db, 'users');
  const q = query(usersRef, where('displayName', '==', username), limit(1));
  const snapshot = await getDocs(q);
  return !snapshot.empty;
}

/**
 * Generate a unique username with collision detection
 * Falls back to simple [Adjective][Noun][6-digits] if max retries exceeded
 */
async function generateUniqueUsername(): Promise<string> {
  // Try generating themed username up to MAX_USERNAME_RETRIES times
  for (let i = 0; i < MAX_USERNAME_RETRIES; i++) {
    const username = generateUsername();
    const exists = await usernameExists(username);

    if (!exists) {
      console.log(`✅ Generated unique username: ${username} (attempt ${i + 1})`);
      return username;
    }

    console.log(`⚠️ Username collision: ${username} (attempt ${i + 1})`);
  }

  // Fallback: Generate simple username with 6-digit number
  console.warn('⚠️ Max retries exceeded, using fallback username format');

  let fallbackUsername: string;
  let attempts = 0;
  const maxFallbackAttempts = 5;

  do {
    const randomAdj = FALLBACK_ADJECTIVES[Math.floor(Math.random() * FALLBACK_ADJECTIVES.length)];
    const randomNoun = FALLBACK_NOUNS[Math.floor(Math.random() * FALLBACK_NOUNS.length)];
    const randomNumber = Math.floor(Math.random() * 900000) + 100000; // 100000-999999
    fallbackUsername = `${randomAdj}${randomNoun}${randomNumber}`;
    attempts++;

    if (attempts >= maxFallbackAttempts) {
      // Final fallback: add timestamp to guarantee uniqueness
      fallbackUsername = `${randomAdj}${randomNoun}${Date.now()}`;
      console.warn('🚨 Using timestamp-based username:', fallbackUsername);
      break;
    }
  } while (await usernameExists(fallbackUsername));

  console.log(`✅ Generated fallback username: ${fallbackUsername}`);
  return fallbackUsername;
}

/**
 * Helper to safely convert Firestore timestamps to Date
 */
function toDate(value: any): Date {
  if (!value) return new Date();
  if (value instanceof Date) return value;
  if (value.toDate && typeof value.toDate === 'function') return value.toDate();
  if (typeof value === 'string') return new Date(value);
  if (typeof value === 'number') return new Date(value);
  return new Date();
}

/**
 * Sign in anonymously
 */
export async function signInAnonymous(): Promise<FirebaseUser> {
  const userCredential = await signInAnonymously(auth);
  return userCredential.user;
}

/**
 * Create user document in Firestore
 */
export async function createUserDocument(userId: string): Promise<void> {
  const userRef = doc(db, 'users', userId);
  const userSnap = await getDoc(userRef);

  // Only create if doesn't exist
  if (!userSnap.exists()) {
    const uniqueUsername = await generateUniqueUsername();

    await setDoc(userRef, {
      displayName: uniqueUsername,
      totalTaps: 0,
      totalSpentCents: 0,
      currentBalance: 10, // 10 free taps
      createdAt: serverTimestamp(),
      lastTapAt: serverTimestamp(),
      lastSyncedAt: serverTimestamp(),
      equippedSkin: 'default',
      hasSeenWelcome: false,
    });
  }
}

/**
 * Get user document from Firestore
 * @param userId - The user ID to fetch
 * @param forceServerRead - If true, bypasses cache and reads directly from server
 */
export async function getUserDocument(userId: string, forceServerRead: boolean = false): Promise<User | null> {
  const userRef = doc(db, 'users', userId);
  // Force server read when explicitly requested (e.g., after sync failures)
  // to ensure we get the most up-to-date balance, not cached stale data
  const readSource = forceServerRead ? 'SERVER' : 'DEFAULT (cache-first)';
  console.log(`📖 [READ SOURCE] Reading user document from ${readSource}`);

  const userSnap = forceServerRead
    ? await getDocFromServer(userRef)
    : await getDoc(userRef);

  if (userSnap.exists()) {
    const data = userSnap.data();
    const balance = data.currentBalance ?? 0;
    console.log(`📖 [READ RESULT] Document read - Balance: ${balance}, Source: ${readSource}, Metadata fromCache: ${userSnap.metadata.fromCache}`);

    return {
      userId,
      displayName: data.displayName || generateUsername(),
      totalTaps: data.totalTaps || 0,
      totalSpentCents: data.totalSpentCents || 0,
      currentBalance: balance,
      createdAt: toDate(data.createdAt),
      lastTapAt: toDate(data.lastTapAt),
      lastSyncedAt: toDate(data.lastSyncedAt || data.createdAt),
      equippedSkin: data.equippedSkin || 'default',
      hasSeenWelcome: data.hasSeenWelcome ?? false,
    };
  }

  return null;
}

/**
 * Mark welcome screen as seen
 */
export async function markWelcomeAsSeen(userId: string): Promise<void> {
  const userRef = doc(db, 'users', userId);
  await updateDoc(userRef, { hasSeenWelcome: true });
}

/**
 * Get current authenticated user
 */
export function getCurrentUser(): FirebaseUser | null {
  return auth.currentUser;
}
