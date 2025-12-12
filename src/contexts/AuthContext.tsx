import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authInstance } from '../config/firebase';
import { User, AuthContextValue } from '../types';
import {
  signInAnonymous,
  createUserDocument,
  getUserDocument,
  markWelcomeAsSeen as markWelcomeAsSeenService,
} from '../services/authService';
import { purchaseEvents } from '../services/iapService';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const LAST_KNOWN_TOTAL_KEY = 'lastKnownTotal';
const LAST_SUCCESSFUL_CLAIM_TAP_KEY = 'lastSuccessfulClaimTap';

// Helper function to save the total (taps + balance) to AsyncStorage
const saveLastKnownTotal = async (total: number) => {
  try {
    await AsyncStorage.setItem(LAST_KNOWN_TOTAL_KEY, String(total));
  } catch (error) {
    console.error('Error saving last known total:', error);
  }
};

// Helper function to get the last known total from AsyncStorage
const getLastKnownTotal = async (): Promise<number | null> => {
  try {
    const value = await AsyncStorage.getItem(LAST_KNOWN_TOTAL_KEY);
    return value ? parseInt(value, 10) : null;
  } catch (error) {
    console.error('Error getting last known total:', error);
    return null;
  }
};

// Helper function to save lastSuccessfulClaimTap to AsyncStorage
const saveLastSuccessfulClaimTap = async (timestamp: number | null) => {
  try {
    if (timestamp === null) {
      await AsyncStorage.removeItem(LAST_SUCCESSFUL_CLAIM_TAP_KEY);
    } else {
      await AsyncStorage.setItem(LAST_SUCCESSFUL_CLAIM_TAP_KEY, String(timestamp));
    }
  } catch (error) {
    console.error('Error saving lastSuccessfulClaimTap:', error);
  }
};

// Helper function to get lastSuccessfulClaimTap from AsyncStorage
const getLastSuccessfulClaimTap = async (): Promise<number | null> => {
  try {
    const value = await AsyncStorage.getItem(LAST_SUCCESSFUL_CLAIM_TAP_KEY);
    return value ? parseInt(value, 10) : null;
  } catch (error) {
    console.error('Error getting lastSuccessfulClaimTap:', error);
    return null;
  }
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    // Listen to auth state changes
    const unsubscribe = authInstance.onAuthStateChanged(async (firebaseUser) => {
      if (firebaseUser) {
        // User is signed in, get their Firestore document
        await createUserDocument(firebaseUser.uid);
        // Force server read on initial load to ensure accurate balance
        // (avoids stale cached balance from previous sessions)
        const userData = await getUserDocument(firebaseUser.uid, true);

        if (userData) {
          // Check if balance increased while app was closed
          const lastKnownTotal = await getLastKnownTotal();
          const currentTotal = userData.totalTaps + userData.currentBalance;

          if (lastKnownTotal !== null && currentTotal > lastKnownTotal) {
            // Emit event to show PurchaseCompleteAlert
            purchaseEvents.emit('purchaseCompleted');
          }

          // Save current total for next comparison
          await saveLastKnownTotal(currentTotal);

          setUser(userData);
        }
        setIsAuthenticated(true);
      } else {
        // No user signed in - sign in anonymously
        try {
          const newUser = await signInAnonymous();
          await createUserDocument(newUser.uid);
          // Force server read for new users too
          const userData = await getUserDocument(newUser.uid, true);

          if (userData) {
            // Save initial total for new users
            const currentTotal = userData.totalTaps + userData.currentBalance;
            await saveLastKnownTotal(currentTotal);

            setUser(userData);
          }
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

      if (userData) {
        // Save initial total
        const currentTotal = userData.totalTaps + userData.currentBalance;
        await saveLastKnownTotal(currentTotal);

        setUser(userData);
      }
      setIsAuthenticated(true);
    } catch (error) {
      console.error('Error signing in anonymously:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const refreshUser = async (forceServerRead: boolean = false, suppressPurchaseEvent: boolean = false) => {
    if (!authInstance.currentUser) return;

    // Capture current totals before refreshing
    const oldTotal = user ? (user.totalTaps + user.currentBalance) : 0;

    const userData = await getUserDocument(authInstance.currentUser.uid, forceServerRead);
    if (userData) {
      // Calculate new total
      const newTotal = userData.totalTaps + userData.currentBalance;

      // Detect balance increase (purchase completed)
      // This catches purchases that completed via webhook while app was backgrounded
      if (newTotal > oldTotal && !suppressPurchaseEvent) {
        // Emit event to show PurchaseCompleteAlert
        purchaseEvents.emit('purchaseCompleted');
      }

      // Save updated total
      await saveLastKnownTotal(newTotal);

      // Save lastSuccessfulClaimTap timestamp
      const claimTimestamp = userData.lastSuccessfulClaimTap ? userData.lastSuccessfulClaimTap.getTime() : null;
      await saveLastSuccessfulClaimTap(claimTimestamp);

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
