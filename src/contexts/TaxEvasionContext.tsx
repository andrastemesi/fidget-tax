import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface TaxEvasionContextValue {
  isTaxEvading: boolean;
  setTaxEvading: (value: boolean) => Promise<void>;
}

const TaxEvasionContext = createContext<TaxEvasionContextValue | undefined>(undefined);

const TAX_EVASION_KEY = 'taxEvasionEnabled';

export function TaxEvasionProvider({ children }: { children: React.ReactNode }) {
  const [isTaxEvading, setIsTaxEvadingState] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  // Load tax evasion state from AsyncStorage on mount
  useEffect(() => {
    const loadTaxEvasionState = async () => {
      try {
        const value = await AsyncStorage.getItem(TAX_EVASION_KEY);
        if (value !== null) {
          setIsTaxEvadingState(value === 'true');
        }
      } catch (error) {
        console.error('Error loading tax evasion state:', error);
      } finally {
        setIsInitialized(true);
      }
    };

    loadTaxEvasionState();
  }, []);

  const setTaxEvading = async (value: boolean) => {
    try {
      setIsTaxEvadingState(value);
      await AsyncStorage.setItem(TAX_EVASION_KEY, String(value));
      console.log(`💼 Tax Evasion mode ${value ? 'ENABLED' : 'DISABLED'} - ${value ? 'Pure fidgeting mode' : 'Full game mode'}`);
    } catch (error) {
      console.error('Error saving tax evasion state:', error);
    }
  };

  const value: TaxEvasionContextValue = {
    isTaxEvading,
    setTaxEvading,
  };

  return <TaxEvasionContext.Provider value={value}>{children}</TaxEvasionContext.Provider>;
}

export function useTaxEvasion() {
  const context = useContext(TaxEvasionContext);
  if (context === undefined) {
    throw new Error('useTaxEvasion must be used within a TaxEvasionProvider');
  }
  return context;
}
