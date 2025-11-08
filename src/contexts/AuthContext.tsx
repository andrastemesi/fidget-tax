import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../config/firebase';
import { User, AuthContextValue } from '../types';
import {
  signInAnonymous,
  createUserDocument,
  getUserDocument,
  markWelcomeAsSeen as markWelcomeAsSeenService,
} from '../services/authService';
import { purchaseEvents } from '../services/iapService';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    // Listen to auth state changes
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // User is signed in, get their Firestore document
        console.log('✅ Firebase user found:', firebaseUser.uid);
        await createUserDocument(firebaseUser.uid);
        // Force server read on initial load to ensure accurate balance
        // (avoids stale cached balance from previous sessions)
        const userData = await getUserDocument(firebaseUser.uid, true);
        console.log('✅ User data loaded:', userData);
        setUser(userData);
        setIsAuthenticated(true);
      } else {
        // No user signed in - sign in anonymously
        console.log('⚠️ No user found, signing in anonymously...');
        try {
          const newUser = await signInAnonymous();
          console.log('✅ Anonymous sign-in successful:', newUser.uid);
          await createUserDocument(newUser.uid);
          // Force server read for new users too
          const userData = await getUserDocument(newUser.uid, true);
          console.log('✅ User document created:', userData);
          setUser(userData);
          setIsAuthenticated(true);
        } catch (error) {
          console.error('❌ Error during auto sign-in:', error);
          setUser(null);
          setIsAuthenticated(false);
        }
      }
      setIsLoading(false);
    });

    // Cleanup subscription on unmount
    return () => unsubscribe();
  }, []);

  const signInAnonymously = async () => {
    setIsLoading(true);
    try {
      const firebaseUser = await signInAnonymous();
      await createUserDocument(firebaseUser.uid);
      // Force server read to get accurate balance
      const userData = await getUserDocument(firebaseUser.uid, true);
      setUser(userData);
      setIsAuthenticated(true);
    } catch (error) {
      console.error('Error signing in anonymously:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const refreshUser = async (forceServerRead: boolean = false) => {
    if (!auth.currentUser) return;

    // Capture current totals before refreshing
    const oldTotal = user ? (user.totalTaps + user.currentBalance) : 0;

    const userData = await getUserDocument(auth.currentUser.uid, forceServerRead);
    if (userData) {
      // Calculate new total
      const newTotal = userData.totalTaps + userData.currentBalance;

      // Detect balance increase (purchase completed)
      // This catches purchases that completed via webhook while app was backgrounded
      if (newTotal > oldTotal) {
        console.log(`💰 Balance increased: ${oldTotal} → ${newTotal} (difference: ${newTotal - oldTotal})`);
        // Emit event to show PurchaseCompleteAlert
        purchaseEvents.emit('purchaseCompleted');
      }

      setUser(userData);
    }
  };

  const markWelcomeAsSeen = async () => {
    if (!user) return;
    try {
      await markWelcomeAsSeenService(user.userId);
      setUser({ ...user, hasSeenWelcome: true });
    } catch (error) {
      console.error('Error marking welcome as seen:', error);
      // Still update local state even if Firestore update fails
      setUser({ ...user, hasSeenWelcome: true });
    }
  };

  const value: AuthContextValue = {
    user,
    isAuthenticated,
    isLoading,
    signInAnonymously,
    refreshUser,
    markWelcomeAsSeen,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
