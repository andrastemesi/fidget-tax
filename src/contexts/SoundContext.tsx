import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { soundService } from '../services/soundService';

interface SoundContextValue {
  isSoundEnabled: boolean;
  setSoundEnabled: (value: boolean) => Promise<void>;
}

const SoundContext = createContext<SoundContextValue | undefined>(undefined);

const SOUND_ENABLED_KEY = 'soundEnabled';

export function SoundProvider({ children }: { children: React.ReactNode }) {
  const [isSoundEnabled, setIsSoundEnabledState] = useState(true); // Default ON
  const [isInitialized, setIsInitialized] = useState(false);

  // Load sound state from AsyncStorage on mount
  useEffect(() => {
    const loadSoundState = async () => {
      try {
        const value = await AsyncStorage.getItem(SOUND_ENABLED_KEY);
        if (value !== null) {
          const enabled = value === 'true';
          setIsSoundEnabledState(enabled);
          soundService.setEnabled(enabled);
        } else {
          // First time - default to ON
          soundService.setEnabled(true);
        }
      } catch (error) {
        console.error('Error loading sound state:', error);
      } finally {
        setIsInitialized(true);
      }
    };

    loadSoundState();
  }, []);

  const setSoundEnabled = async (value: boolean) => {
    try {
      setIsSoundEnabledState(value);
      soundService.setEnabled(value);
      await AsyncStorage.setItem(SOUND_ENABLED_KEY, String(value));
      console.log(`🔊 Sound ${value ? 'ENABLED' : 'DISABLED'}`);
    } catch (error) {
      console.error('Error saving sound state:', error);
    }
  };

  const value: SoundContextValue = {
    isSoundEnabled,
    setSoundEnabled,
  };

  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound() {
  const context = useContext(SoundContext);
  if (context === undefined) {
    throw new Error('useSound must be used within a SoundProvider');
  }
  return context;
}
