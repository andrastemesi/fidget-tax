import React, { createContext, useContext, useCallback, useEffect } from 'react';
import { TAP_BUNDLES, PRODUCT_IDS, purchaseEvents } from '../services/iapService';
import { useAuth } from './AuthContext';
import { TapBundle } from '../types';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../config/firebase';
import { Platform } from 'react-native';

// Conditional import for expo-iap - only works on native platforms with dev client
let useIAP: any = null;
let Product: any = null;
let Purchase: any = null;

try {
  const expoIap = require('expo-iap');
  useIAP = expoIap.useIAP;
  Product = expoIap.Product;
  Purchase = expoIap.Purchase;
} catch (e) {
  console.warn('⚠️ expo-iap not available - running in dev/web mode');
}

interface IAPContextType {
  connected: boolean;
  products: TapBundle[];
  isInitializing: boolean;
  purchaseProduct: (productId: string) => Promise<{ success: boolean; pending: boolean }>;
  processPendingPurchases: () => Promise<void>;
}

const IAPContext = createContext<IAPContextType | undefined>(undefined);

export function IAPProvider({ children }: { children: React.ReactNode }) {
  const { user, refreshUser } = useAuth();
  const [isInitializing, setIsInitializing] = React.useState(true);

  // Check if useIAP is available
  const iapAvailable = useIAP !== null;

  // Set up useIAP hook with callbacks (or use fallback)
  const iapHook = iapAvailable ? useIAP({
    onPurchaseSuccess: async (purchase: any) => {
      // Validate purchase with backend
      try {
        const validationResult = await validatePurchase(purchase, user?.userId || '');

        if (validationResult.success && !validationResult.pending) {
          // Purchase completed - finish transaction
          await finishTransaction({ purchase, isConsumable: true });

          // Refresh user data
          await refreshUser();

          // Emit event to show purchase complete modal
          purchaseEvents.emit('purchaseCompleted', purchase.productId);
        } else if (validationResult.success && validationResult.pending) {
          // Pending purchase - don't finish transaction yet
          // Emit event to show pending purchase alert
          purchaseEvents.emit('purchasePending', purchase.productId);
        } else {
          // Validation failed - still finish to prevent stuck purchases
          await finishTransaction({ purchase, isConsumable: true });
          console.error('❌ Purchase validation failed');
        }
      } catch (error) {
        console.error('❌ Error validating purchase:', error);
        // Finish transaction to prevent stuck state
        try {
          await finishTransaction({ purchase, isConsumable: true });
        } catch (finishError) {
          console.error('❌ Failed to finish transaction:', finishError);
        }
      }
    },
    onPurchaseError: (error: any) => {
      console.error('❌ Purchase error event:', error);
    },
  }) : {
    connected: false,
    products: [],
    availablePurchases: [],
    fetchProducts: async () => {},
    requestPurchase: async () => {},
    finishTransaction: async () => {},
    getAvailablePurchases: async () => {},
  };

  // Destructure with safe defaults
  const {
    connected = false,
    products: rawProducts = [],
    availablePurchases = [],
    fetchProducts: fetchProductsHook = async () => {},
    requestPurchase: requestPurchaseHook = async () => {},
    finishTransaction = async () => {},
    getAvailablePurchases = async () => {},
  } = iapHook;

  // Load products when connected
  useEffect(() => {
    if (!iapAvailable) {
      // IAP not available - mark as not initializing
      setIsInitializing(false);
      return;
    }

    if (connected) {
      setIsInitializing(true);
      fetchProductsHook({ skus: PRODUCT_IDS, type: 'in-app' })
        .catch((error) => {
          console.error('❌ Failed to load products:', error);
        })
        .finally(() => {
          setIsInitializing(false);
        });
    } else {
      setIsInitializing(false);
    }
  }, [iapAvailable, connected, fetchProductsHook]);

  // Merge loaded products with bundle info
  const products: TapBundle[] = React.useMemo(() => {
    if (!rawProducts || rawProducts.length === 0) {
      return TAP_BUNDLES;
    }

    return TAP_BUNDLES.map(bundle => {
      const loadedProduct = rawProducts.find((p: Product) => p.id === bundle.productId);

      if (loadedProduct && loadedProduct.displayPrice) {
        return {
          ...bundle,
          price: loadedProduct.displayPrice,
        };
      }

      return bundle;
    });
  }, [rawProducts]);

  // Purchase a product
  const purchaseProduct = useCallback(async (productId: string): Promise<{ success: boolean; pending: boolean }> => {
    if (!user) {
      throw new Error('You must be logged in to make a purchase');
    }

    if (!connected) {
      throw new Error('Store not connected. Please check your internet connection and try again.');
    }

    try {
      // Request purchase - result will come via onPurchaseSuccess/onPurchaseError callbacks
      await requestPurchaseHook({
        request: {
          ios: {
            sku: productId,
            appAccountToken: user.userId  // iOS: embed userId for webhook recovery
          },
          android: {
            skus: [productId],
            obfuscatedAccountIdAndroid: user.userId  // Android: embed userId for webhook recovery
          }
        },
        type: 'in-app'
      });

      // For now, return success - actual validation happens in callback
      return { success: true, pending: false };
    } catch (error: any) {
      console.error('❌ Purchase request error:', error);

      // User cancelled
      if (error?.code === 'user-cancelled') {
        return { success: false, pending: false };
      }

      throw error;
    }
  }, [user, connected, requestPurchaseHook, refreshUser]);

  // Process pending purchases
  const processPendingPurchases = useCallback(async () => {
    if (!iapAvailable || !connected || !user?.userId) {
      return;
    }

    try {
      await getAvailablePurchases();

      if (!availablePurchases || availablePurchases.length === 0) {
        return;
      }

      for (const purchase of availablePurchases) {
        try {
          const validationResult = await validatePurchase(purchase, user.userId);

          if (validationResult.success) {
            if (validationResult.pending) {
              // Still pending - leave transaction open
            } else {
              // Completed - finish transaction
              await finishTransaction({ purchase, isConsumable: true });

              // Emit event to show purchase complete modal
              purchaseEvents.emit('purchaseCompleted', purchase.productId);
            }
          } else {
            // Validation failed - finish to prevent stuck state
            await finishTransaction({ purchase, isConsumable: true });
          }
        } catch (error) {
          console.error(`❌ Error processing pending purchase:`, error);
          // Still try to finish the transaction
          try {
            await finishTransaction({ purchase, isConsumable: true });
          } catch (finishError) {
            console.error('❌ Failed to finish stuck transaction:', finishError);
          }
        }
      }
    } catch (error) {
      console.error('❌ Error checking pending purchases:', error);
    }
  }, [iapAvailable, connected, user?.userId, availablePurchases, getAvailablePurchases, finishTransaction]);

  const value: IAPContextType = {
    connected,
    products,
    isInitializing,
    purchaseProduct,
    processPendingPurchases,
  };

  return <IAPContext.Provider value={value}>{children}</IAPContext.Provider>;
}

export function useIAPContext() {
  const context = useContext(IAPContext);
  if (context === undefined) {
    throw new Error('useIAPContext must be used within an IAPProvider');
  }
  return context;
}

// Helper function to validate purchase with backend
async function validatePurchase(purchase: any, userId: string): Promise<{ success: boolean; pending: boolean }> {
  try {
    const validatePurchaseFn = httpsCallable(functions, 'validatePurchase');

    const platformOS = Platform?.OS || 'android';
    const platform = platformOS === 'ios' ? 'ios' : 'android';

    // expo-iap uses purchaseToken for both iOS (JWS) and Android (token)
    const receipt = purchase.purchaseToken;

    if (!receipt) {
      console.error('❌ No purchase token found in purchase object:', purchase);
      return { success: false, pending: false };
    }

    const result = await validatePurchaseFn({
      userId,
      productId: purchase.productId,
      receipt,
      platform,
      packageName: platformOS === 'android' ? 'com.fidgettax.app' : undefined,
    });

    const data = result.data as { success: boolean; pending?: boolean; tapsAdded?: number; newBalance?: number; message?: string; error?: string };

    if (data.success && data.pending) {
      return { success: true, pending: true };
    } else if (data.success) {
      return { success: true, pending: false };
    } else {
      console.error('❌ Purchase validation error:', data.error);
      return { success: false, pending: false };
    }
  } catch (error) {
    console.error('❌ Error validating purchase:', error);
    return { success: false, pending: false };
  }
}

