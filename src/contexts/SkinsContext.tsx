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

  // Sync skins from user data
  useEffect(() => {
    if (user) {
      setCurrentSkinState(user.equippedSkin || 'default');
      setUnlockedSkins(new Set(user.unlockedSkins || ['default']));
    }
  }, [user]);

  const setCurrentSkin = async (skinId: string) => {
    if (!user) return;

    if (unlockedSkins.has(skinId)) {
      setCurrentSkinState(skinId);
      // Sync to Firestore
      await tapSyncService.updateEquippedSkin(user.userId, skinId);
    }
  };

  const unlockSkin = async (skinId: string) => {
    if (!user) return;

    const skin = COSMETIC_SKINS.find(s => s.id === skinId);
    if (!skin) return;

    const newUnlocked = new Set(unlockedSkins).add(skinId);
    setUnlockedSkins(newUnlocked);

    // Sync to Firestore
    await tapSyncService.unlockSkin(user.userId, skinId, skin.price);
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
