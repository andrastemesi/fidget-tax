import auth, { FirebaseAuthTypes } from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';
import functions from '@react-native-firebase/functions';
import { authInstance, db, functionsInstance } from '../config/firebase';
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
export async function signInAnonymous(): Promise<FirebaseAuthTypes.User> {
  const userCredential = await authInstance.signInAnonymously();
  return userCredential.user;
}

/**
 * Create user document via Cloud Function (server-side)
 * This ensures username generation and validation happens securely on the server
 */
export async function createUserDocument(userId: string): Promise<void> {
  try {
    // Call the Cloud Function to create user document
    const createUserFunction = functionsInstance.httpsCallable('createUser');
    await createUserFunction();
  } catch (error) {
    console.error('❌ Error calling createUser Cloud Function:', error);
    throw error;
  }
}

/**
 * Get user document from Firestore
 * @param userId - The user ID to fetch
 * @param forceServerRead - If true, bypasses cache and reads directly from server
 */
export async function getUserDocument(userId: string, forceServerRead: boolean = false): Promise<User | null> {
  const userRef = db.collection('users').doc(userId);

  // Force server read when explicitly requested (e.g., after sync failures)
  // to ensure we get the most up-to-date balance, not cached stale data
  const userSnap = forceServerRead
    ? await userRef.get({ source: 'server' })
    : await userRef.get();

  const data = userSnap.data();
  if (data) {

    const balance = data.currentBalance ?? 0;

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
      lastSuccessfulClaimTap: data.lastSuccessfulClaimTap ? toDate(data.lastSuccessfulClaimTap) : null,
    };
  }

  return null;
}

/**
 * Mark welcome screen as seen
 */
export async function markWelcomeAsSeen(userId: string): Promise<void> {
  const userRef = db.collection('users').doc(userId);
  await userRef.update({ hasSeenWelcome: true });
}

/**
 * Get current authenticated user
 */
export function getCurrentUser(): FirebaseAuthTypes.User | null {
  return authInstance.currentUser;
}
