import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../config/firebase';
import { User, AuthContextValue } from '../types';
import {
  signInAnonymous,
  createUserDocument,
  getUserDocument,
  updateUserDisplayName,
  markWelcomeAsSeen as markWelcomeAsSeenService,
} from '../services/authService';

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
        const userData = await getUserDocument(firebaseUser.uid);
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
          const userData = await getUserDocument(newUser.uid);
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
      const userData = await getUserDocument(firebaseUser.uid);
      setUser(userData);
      setIsAuthenticated(true);
    } catch (error) {
      console.error('Error signing in anonymously:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const updateDisplayName = async (name: string) => {
    if (!user) return;
    await updateUserDisplayName(user.userId, name);
    setUser({ ...user, displayName: name });
  };

  const refreshUser = async () => {
    if (!auth.currentUser) return;
    const userData = await getUserDocument(auth.currentUser.uid);
    if (userData) {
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
    updateDisplayName,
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
