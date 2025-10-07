// Conditional import for IAP - only works on native platforms
let IAPModule: any = null;
try {
  IAPModule = require('expo-in-app-purchases');
} catch (e) {
  console.warn('⚠️ IAP module not available (web/dev mode)');
}

import { httpsCallable } from 'firebase/functions';
import { Platform } from 'react-native';
import { TapBundle } from '../types';
import { functions } from '../config/firebase';

// Product IDs matching the bundles in the shop
export const PRODUCT_IDS = [
  'fidget_tax_100',   // $0.99 - 100 taps
  'fidget_tax_420',   // $4.20 - 420 taps
  'fidget_tax_1000',  // $9.99 - 1000 taps
  'fidget_tax_6969',  // $69.69 - 6969 taps
  'fidget_tax_10000', // $99.99 - 10,000 taps
];

// Bundle configuration
export const TAP_BUNDLES: TapBundle[] = [
  {
    productId: 'fidget_tax_100',
    taps: 100,
    price: '$0.99',
    priceCents: 99,
    title: '🤏 Budget Baller',
    description: 'for the financially responsible',
    badge: '🪙 BEST VALUE',
  },
  {
    productId: 'fidget_tax_420',
    taps: 420,
    price: '$4.19',
    priceCents: 419,
    title: '🍃 Chill Vibes Pack',
    description: 'zen mode activated',
    badge: '😌 VIBES',
  },
  {
    productId: 'fidget_tax_1000',
    taps: 1000,
    price: '$9.99',
    priceCents: 999,
    title: '🤡 Rich Genius Bundle',
    description: 'unlocks golden badge',
    badge: '⭐ MOST POPULAR',
  },
  {
    productId: 'fidget_tax_6969',
    taps: 6969,
    price: '$69.69',
    priceCents: 6969,
    title: '😤 Sigma Grindpack',
    description: 'your hustle coach approves',
    badge: '💪 GYMBRO',
  },
  {
    productId: 'fidget_tax_10000',
    taps: 10000,
    price: '$99.99',
    priceCents: 9999,
    title: '🚨 Touch Grass (pls)',
    description: 'includes a free breath of fresh air',
    badge: '🐋 WHALE ALERT',
  },
];

class IAPService {
  private isConnected: boolean = false;
  private products: any[] = [];

  /**
   * Initialize IAP connection
   */
  async initialize(): Promise<void> {
    // Check if IAP module is available
    if (!IAPModule) {
      console.warn('⚠️ IAP not available - running in dev/web mode');
      return;
    }

    try {
      const { connectAsync, IAPResponseCode } = IAPModule;
      const { responseCode } = await connectAsync();

      if (responseCode === IAPResponseCode.OK) {
        this.isConnected = true;
        console.log('✅ IAP connected');
        await this.loadProducts();
      } else {
        console.error('❌ Failed to connect to IAP:', responseCode);
      }
    } catch (error) {
      console.error('❌ IAP initialization error:', error);
    }
  }

  /**
   * Load available products from app stores
   */
  async loadProducts(): Promise<void> {
    if (!IAPModule) return;

    try {
      const { getProductsAsync, IAPResponseCode } = IAPModule;
      const { responseCode, results } = await getProductsAsync(PRODUCT_IDS);

      if (responseCode === IAPResponseCode.OK) {
        this.products = results || [];
        console.log(`✅ Loaded ${this.products.length} products`);
      } else {
        console.error('❌ Failed to load products:', responseCode);
      }
    } catch (error) {
      console.error('❌ Error loading products:', error);
    }
  }

  /**
   * Get available products
   */
  getProducts(): TapBundle[] {
    // Return static bundles (prices are fixed in our app)
    // In production, you'd merge with actual store prices
    return TAP_BUNDLES;
  }

  /**
   * Purchase a product
   */
  async purchaseProduct(productId: string, userId: string): Promise<boolean> {
    if (!IAPModule || !this.isConnected) {
      console.error('❌ IAP not connected');
      throw new Error('IAP not initialized');
    }

    try {
      const { purchaseItemAsync, finishTransactionAsync, IAPResponseCode } = IAPModule;

      // Initiate purchase
      const { responseCode, results } = await purchaseItemAsync(productId);

      if (responseCode === IAPResponseCode.OK && results && results.length > 0) {
        const purchase = results[0];

        // Validate purchase with backend
        const success = await this.validatePurchase(purchase, userId);

        if (success) {
          // Finish transaction
          await finishTransactionAsync(purchase, true);
          console.log('✅ Purchase completed and validated');
          return true;
        } else {
          // Failed validation
          await finishTransactionAsync(purchase, false);
          console.error('❌ Purchase validation failed');
          return false;
        }
      } else if (responseCode === IAPResponseCode.USER_CANCELED) {
        console.log('User canceled purchase');
        return false;
      } else {
        console.error('❌ Purchase failed:', responseCode);
        return false;
      }
    } catch (error) {
      console.error('❌ Purchase error:', error);
      throw error;
    }
  }

  /**
   * Validate purchase with Firebase Cloud Function
   */
  private async validatePurchase(purchase: any, userId: string): Promise<boolean> {
    try {
      const validatePurchaseFn = httpsCallable(functions, 'validatePurchase');

      const platform = Platform.OS === 'ios' ? 'ios' : 'android';

      // Get receipt from purchase
      const receipt = Platform.OS === 'ios'
        ? purchase.transactionReceipt
        : JSON.stringify(purchase);

      const result = await validatePurchaseFn({
        userId,
        productId: purchase.productId,
        receipt,
        platform,
      });

      const data = result.data as { success: boolean; tapsAdded?: number; newBalance?: number; error?: string };

      if (data.success) {
        console.log(`✅ Purchase validated: +${data.tapsAdded} taps, new balance: ${data.newBalance}`);
        return true;
      } else {
        console.error('❌ Purchase validation error:', data.error);
        return false;
      }
    } catch (error) {
      console.error('❌ Error validating purchase:', error);
      return false;
    }
  }

  /**
   * Restore previous purchases
   */
  async restorePurchases(userId: string): Promise<number> {
    if (!IAPModule) return 0;

    try {
      const { getPurchaseHistoryAsync, IAPResponseCode } = IAPModule;
      const { responseCode, results } = await getPurchaseHistoryAsync();

      if (responseCode === IAPResponseCode.OK && results) {
        let restoredCount = 0;

        for (const purchase of results) {
          const success = await this.validatePurchase(purchase, userId);
          if (success) {
            restoredCount++;
          }
        }

        console.log(`✅ Restored ${restoredCount} purchases`);
        return restoredCount;
      } else {
        console.error('❌ Failed to restore purchases:', responseCode);
        return 0;
      }
    } catch (error) {
      console.error('❌ Error restoring purchases:', error);
      return 0;
    }
  }

  /**
   * Check if IAP is available
   */
  isAvailable(): boolean {
    return this.isConnected;
  }
}

// Export singleton instance
export const iapService = new IAPService();
