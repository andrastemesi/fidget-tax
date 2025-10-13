import React, { createContext, useContext, useState, useEffect } from 'react';
import { COSMETIC_SKINS } from '../constants/chaos';
import { useAuth } from './AuthContext';
import { tapSyncService } from '../services/tapSyncService';

interface SkinsContextValue {
  currentSkin: string;
  unlockedSkins: Set<string>;
  setCurrentSkin: (skinId: string) => Promise<void>;
  unlockSkin: (skinId: string) => Promise<void>;
  canUnlockSkin: (skinId: string, totalTaps: number) => boolean;
}

const SkinsContext = createContext<SkinsContextValue | undefined>(undefined);

export function SkinsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [currentSkin, setCurrentSkinState] = useState('default');
  const [unlockedSkins, setUnlockedSkins] = useState<Set<string>>(new Set(['default']));
  const [isInitialized, setIsInitialized] = useState(false);

  // Sync skins from user data and compute unlocked skins based on totalTaps
  useEffect(() => {
    if (user) {
      setCurrentSkinState(user.equippedSkin || 'default');

      // Compute which skins should be unlocked based on totalTaps
      const totalTaps = user.totalTaps || 0;
      const computedUnlocked = new Set<string>(['default']); // Always include default

      COSMETIC_SKINS.forEach((skin) => {
        if (totalTaps >= skin.price) {
          computedUnlocked.add(skin.id);
        }
      });

      setUnlockedSkins(computedUnlocked);
      setIsInitialized(true);
    }
  }, [user]);

  // Auto-unlock skins when tap count threshold is reached (no Firestore sync needed)
  useEffect(() => {
    // Don't run on initial mount - only when taps increase
    if (!user || !isInitialized) return;

    const totalTaps = user.totalTaps || 0;
    const newUnlocked = new Set<string>(['default']);

    // Recompute which skins should be unlocked
    COSMETIC_SKINS.forEach((skin) => {
      if (totalTaps >= skin.price) {
        newUnlocked.add(skin.id);
      }
    });

    // Update local state
    setUnlockedSkins(newUnlocked);
  }, [user?.totalTaps, isInitialized]);

  const setCurrentSkin = async (skinId: string) => {
    if (!user) return;

    if (unlockedSkins.has(skinId)) {
      // Update local state immediately for instant UI feedback
      setCurrentSkinState(skinId);

      // Sync to Firestore in background (fire-and-forget)
      tapSyncService.updateEquippedSkin(user.userId, skinId).catch((error) => {
        console.error('Failed to sync equipped skin to backend:', error);
        // Optionally revert the local state if backend fails
      });
    }
  };

  const unlockSkin = async (skinId: string) => {
    if (!user) return;

    const skin = COSMETIC_SKINS.find(s => s.id === skinId);
    if (!skin) return;

    // Skins are auto-unlocked based on totalTaps, no manual unlock needed
    // This function is kept for API compatibility but does nothing
  };

  const canUnlockSkin = (skinId: string, totalTaps: number) => {
    const skin = COSMETIC_SKINS.find(s => s.id === skinId);
    return skin ? totalTaps >= skin.price : false;
  };

  const value: SkinsContextValue = {
    currentSkin,
    unlockedSkins,
    setCurrentSkin,
    unlockSkin,
    canUnlockSkin,
  };

  return <SkinsContext.Provider value={value}>{children}</SkinsContext.Provider>;
}

export function useSkins() {
  const context = useContext(SkinsContext);
  if (context === undefined) {
    throw new Error('useSkins must be used within a SkinsProvider');
  }
  return context;
}
