import { signInAnonymously, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, getDocFromServer, updateDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions } from '../config/firebase';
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
 * Create user document via Cloud Function (server-side)
 * This ensures username generation and validation happens securely on the server
 */
export async function createUserDocument(userId: string): Promise<void> {
  try {
    // Call the Cloud Function to create user document
    const createUserFunction = httpsCallable(functions, 'createUser');
    const result = await createUserFunction();

    console.log('✅ User creation result:', result.data);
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
