import { signInAnonymously, User as FirebaseUser } from 'firebase/auth';
import { doc, setDoc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { User } from '../types';
import { generateUsername } from '../utils/usernameGenerator';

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
    await setDoc(userRef, {
      displayName: generateUsername(),
      totalTaps: 0,
      totalSpentCents: 0,
      currentBalance: 5, // 5 free taps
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
 */
export async function getUserDocument(userId: string): Promise<User | null> {
  const userRef = doc(db, 'users', userId);
  const userSnap = await getDoc(userRef);

  if (userSnap.exists()) {
    const data = userSnap.data();
    return {
      userId,
      displayName: data.displayName || generateUsername(),
      totalTaps: data.totalTaps || 0,
      totalSpentCents: data.totalSpentCents || 0,
      currentBalance: data.currentBalance || 5,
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
 * Update user's display name
 */
export async function updateUserDisplayName(
  userId: string,
  displayName: string
): Promise<void> {
  const userRef = doc(db, 'users', userId);
  await updateDoc(userRef, { displayName });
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
