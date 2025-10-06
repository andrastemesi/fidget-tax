import { signInAnonymously, User as FirebaseUser } from 'firebase/auth';
import { doc, setDoc, getDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { User } from '../types';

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
    const now = new Date();
    const userData: Omit<User, 'userId'> = {
      displayName: `User #${userId.slice(-5)}`,
      totalTaps: 0,
      totalSpentCents: 0,
      currentBalance: 5, // 5 free taps
      weeklyTaps: 0,
      createdAt: now,
      lastTapAt: now,
      lastSyncedAt: now,
      unlockedAchievements: [],
      unlockedSkins: ['default'],
      equippedSkin: 'default',
    };

    await setDoc(userRef, {
      ...userData,
      createdAt: userData.createdAt.toISOString(),
      lastTapAt: userData.lastTapAt.toISOString(),
      lastSyncedAt: userData.lastSyncedAt.toISOString(),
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
      displayName: data.displayName || `User #${userId.slice(-5)}`,
      totalTaps: data.totalTaps || 0,
      totalSpentCents: data.totalSpentCents || 0,
      currentBalance: data.currentBalance || 5,
      weeklyTaps: data.weeklyTaps || 0,
      createdAt: new Date(data.createdAt),
      lastTapAt: new Date(data.lastTapAt),
      lastSyncedAt: new Date(data.lastSyncedAt || data.createdAt),
      unlockedAchievements: data.unlockedAchievements || [],
      unlockedSkins: data.unlockedSkins || ['default'],
      equippedSkin: data.equippedSkin || 'default',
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
 * Get current authenticated user
 */
export function getCurrentUser(): FirebaseUser | null {
  return auth.currentUser;
}
