// Conditional import for IAP - only works on native platforms
let IAPModule: any = null;
try {
  IAPModule = require('expo-iap');
} catch (e) {
  console.warn('⚠️ IAP module not available (web/dev mode)');
}

import { httpsCallable } from 'firebase/functions';
import { Platform, Alert } from 'react-native';
import { TapBundle } from '../types';
import { functions } from '../config/firebase';

// Simple event emitter for purchase events
class SimpleEventEmitter {
  private listeners: { [key: string]: Function[] } = {};

  on(event: string, callback: Function) {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event].push(callback);
  }

  off(event: string, callback: Function) {
    if (!this.listeners[event]) return;
    this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
  }

  emit(event: string, ...args: any[]) {
    if (!this.listeners[event]) return;
    this.listeners[event].forEach(callback => callback(...args));
  }
}

export const purchaseEvents = new SimpleEventEmitter();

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
    description: 'For the financially responsible',
    badge: '🪙 BEST VALUE',
  },
  {
    productId: 'fidget_tax_420',
    taps: 420,
    price: '$4.20',
    priceCents: 420,
    title: '🍃 Chill Vibes Pack',
    description: 'Elevated experience',
    badge: '😌 VIBES',
  },
  {
    productId: 'fidget_tax_1000',
    taps: 1000,
    price: '$9.99',
    priceCents: 999,
    title: '🎩 Old Money Bundle',
    description: 'Distinguished tier',
    badge: '⭐ MOST POPULAR',
  },
  {
    productId: 'fidget_tax_6969',
    taps: 6969,
    price: '$69.69',
    priceCents: 6969,
    title: '😤 Sigma Grindpack',
    description: 'Hustle coach approves',
    badge: '💪 GYMBRO',
  },
  {
    productId: 'fidget_tax_10000',
    taps: 10000,
    price: '$99.99',
    priceCents: 9999,
    title: '🐋 WHALE CONSIGNMENT',
    description: 'Ultimate indulgence',
    badge: '💎 FOR VISIONARY LEADERS',
  },
];

class IAPService {
  private isConnected: boolean = false;
  private products: any[] = [];
  private purchaseUpdateListener: any = null;
  private purchaseErrorListener: any = null;

  /**
   * Initialize IAP connection
   */
  async initialize(): Promise<void> {
    // Import Alert for debugging
    const { Alert } = await import('react-native');

    // Check if already connected (idempotent - safe to call multiple times)
    if (this.isConnected) {
      console.log('✅ IAP already connected, skipping initialization');
      return;
    }

    // Check if IAP module is available
    if (!IAPModule) {
      console.warn('⚠️ IAP not available - running in dev/web mode');
      Alert.alert('Debug: IAP Module', 'IAP module not loaded - running in dev mode');
      return;
    }

    Alert.alert('Debug: IAP Init', 'Initializing IAP connection...');

    try {
      const { initConnection } = IAPModule;
      await initConnection();

      this.isConnected = true;
      console.log('✅ IAP connected');
      Alert.alert('Debug: IAP Connected', 'Successfully connected to store');
      await this.loadProducts();
    } catch (error) {
      console.error('❌ IAP initialization error:', error);
      Alert.alert(
        'Debug: IAP Init Failed',
        `Failed to initialize:\n${error instanceof Error ? error.message : JSON.stringify(error)}`
      );
    }
  }

  /**
   * Process any pending purchases from previous sessions
   * Call this after user is authenticated
   */
  async processPendingPurchases(userId: string): Promise<void> {
    if (!IAPModule || !this.isConnected) {
      console.log('⚠️ IAP not connected, skipping pending purchases check');
      Alert.alert('Debug: IAP Not Connected', 'Skipping pending purchases check - IAP not connected');
      return;
    }

    try {
      const { getAvailablePurchases, finishTransaction } = IAPModule;
      const pending = await getAvailablePurchases();

      if (!pending || pending.length === 0) {
        console.log('✅ No pending purchases');
        Alert.alert('Debug: Pending Purchases', 'No pending purchases found');
        return;
      }

      console.log(`🔄 Processing ${pending.length} pending purchase(s)`);
      Alert.alert('Debug: Pending Purchases', `Processing ${pending.length} pending purchase(s)`);

      for (const purchase of pending) {
        try {
          console.log(`🔄 Validating pending purchase: ${purchase.productId}`);
          Alert.alert('Debug: Validating Purchase', `Validating pending purchase: ${purchase.productId}`);
          const validationResult = await this.validatePurchase(purchase, userId);

          if (validationResult.success) {
            if (validationResult.pending) {
              // DO NOT finish transaction - still pending in backend
              // Leave it open so future polling can detect when webhook completes
              console.log(`⏳ Purchase still pending in backend: ${purchase.productId} - transaction left open`);
              Alert.alert('Debug: Still Pending', `Purchase still pending in backend: ${purchase.productId}\nTransaction left open for webhook completion`);
            } else {
              // Purchase completed in backend - now finish transaction
              console.log(`✅ Pending purchase completed in backend: ${purchase.productId}`);
              Alert.alert('Debug: Purchase Completed', `Pending purchase completed in backend: ${purchase.productId}\nFinishing transaction...`);
              await finishTransaction({ purchase, isConsumable: true });

              // Emit event to show purchase complete modal
              purchaseEvents.emit('purchaseCompleted', purchase.productId);
            }
          } else {
            // Validation failed - finish transaction to prevent it getting stuck
            console.log(`⚠️ Pending purchase validation failed: ${purchase.productId} - finishing transaction`);
            Alert.alert('Debug: Validation Failed', `Pending purchase validation failed: ${purchase.productId}\nFinishing transaction to prevent stuck state`);
            await finishTransaction({ purchase, isConsumable: true });
          }
        } catch (error) {
          console.error(`❌ Error processing pending purchase:`, error);
          Alert.alert('Debug: Processing Error', `Error processing pending purchase:\n${error instanceof Error ? error.message : JSON.stringify(error)}`);
          // Still try to finish the transaction to prevent it getting stuck
          try {
            await finishTransaction({ purchase, isConsumable: true });
          } catch (finishError) {
            console.error('❌ Failed to finish stuck transaction:', finishError);
            Alert.alert('Debug: Finish Transaction Failed', `Failed to finish stuck transaction:\n${finishError instanceof Error ? finishError.message : JSON.stringify(finishError)}`);
          }
        }
      }
    } catch (error) {
      console.error('❌ Error checking pending purchases:', error);
      Alert.alert('Debug: Error', `Error checking pending purchases:\n${error instanceof Error ? error.message : JSON.stringify(error)}`);
    }
  }

  /**
   * Load available products from app stores
   */
  async loadProducts(): Promise<void> {
    const { Alert } = await import('react-native');

    if (!IAPModule) return;

    Alert.alert('Debug: Loading Products', `Attempting to load ${PRODUCT_IDS.length} products...`);

    try {
      const { fetchProducts } = IAPModule;
      const products = await fetchProducts({ skus: PRODUCT_IDS, type: 'inapp' });

      this.products = products || [];
      console.log(`✅ Loaded ${this.products.length} products`);

      // Log each product's localized price for debugging
      this.products.forEach(product => {
        console.log(`📋 Product: ${product.id} - Display Price: ${product.displayPrice || 'N/A'} - Currency: ${product.currency || 'N/A'}`);
      });

      if (this.products.length === 0) {
        Alert.alert(
          'Debug: No Products',
          `Could not load any products from Play Store.\n\nProduct IDs: ${PRODUCT_IDS.join(', ')}\n\nThis means products are not yet available in Play Console.`
        );
      } else {
        Alert.alert(
          'Debug: Products Loaded',
          `Successfully loaded ${this.products.length}/${PRODUCT_IDS.length} products:\n${this.products.map(p => p.id).join(', ')}`
        );
      }
    } catch (error) {
      console.error('❌ Error loading products:', error);
      Alert.alert(
        'Debug: Load Products Error',
        `Failed to load products:\n${error instanceof Error ? error.message : JSON.stringify(error)}`
      );
    }
  }

  /**
   * Get available products with localized prices
   */
  getProducts(): TapBundle[] {
    // Merge loaded product prices with static bundle info
    if (!this.products || this.products.length === 0) {
      return TAP_BUNDLES;
    }

    return TAP_BUNDLES.map(bundle => {
      const loadedProduct = this.products.find(p => p.id === bundle.productId);

      if (loadedProduct && loadedProduct.displayPrice) {
        // Use the localized price from the store
        console.log(`📋 Using localized price for ${bundle.productId}: ${loadedProduct.displayPrice}`);
        return {
          ...bundle,
          price: loadedProduct.displayPrice, // Localized price string (e.g., "€0,99", "£0.99", "$0.99", "CHF 0.95")
          // Keep priceCents for reference, though it may not match exactly due to currency conversion
        };
      }

      return bundle;
    });
  }

  /**
   * Get a single product with localized price
   */
  getProduct(productId: string): TapBundle | undefined {
    const products = this.getProducts();
    return products.find(p => p.productId === productId);
  }

  /**
   * Purchase a product
   */
  async purchaseProduct(productId: string, userId: string): Promise<{ success: boolean; pending: boolean }> {
    // Import Alert for debugging
    const { Alert } = await import('react-native');

    if (!IAPModule || !this.isConnected) {
      console.error('❌ IAP not connected');
      Alert.alert('Debug: IAP Not Connected', 'IAP module is not initialized or not connected');
      throw new Error('IAP not initialized');
    }

    try {
      const { requestPurchase, finishTransaction, getProducts } = IAPModule;

      console.log(`🛒 Attempting purchase: ${productId}`);
      Alert.alert('Debug: Starting Purchase', `Attempting to purchase: ${productId}`);

      // Verify the product exists before attempting purchase
      try {
        const { fetchProducts: fetchProductsFunc } = IAPModule;
        Alert.alert('Debug: Loading Product', `Checking if ${productId} exists in store...`);
        const availableProducts = await fetchProductsFunc({ skus: [productId], type: 'inapp' });
        console.log('📋 Available products:', availableProducts);

        if (!availableProducts || availableProducts.length === 0) {
          Alert.alert(
            'Debug: Product Not Found',
            `Product ${productId} not found in Play Store.\n\nThis usually means:\n- Product not created in Play Console\n- Product not activated\n- Products need 24h to propagate`
          );
          throw new Error(`Product ${productId} not found in Play Store. Make sure it's created and activated in Play Console.`);
        }

        Alert.alert(
          'Debug: Product Found',
          `Found product: ${availableProducts[0].productId}\nPrice: ${availableProducts[0].displayPrice || availableProducts[0].price || 'Unknown'}\nCurrency: ${availableProducts[0].currency || 'Unknown'}`
        );
      } catch (loadError) {
        console.error('❌ Failed to load product:', loadError);
        Alert.alert(
          'Debug: Load Error',
          `Failed to load product:\n${loadError instanceof Error ? loadError.message : JSON.stringify(loadError)}`
        );
        throw new Error(`Failed to load product: ${loadError instanceof Error ? loadError.message : 'Unknown error'}`);
      }

      // Initiate purchase (expo-iap 3.x API)
      Alert.alert('Debug: Opening Store', 'About to call requestPurchase...');

      // expo-iap 3.x uses event listeners for purchase results
      // Set up a promise that resolves when purchase completes or errors
      const purchasePromise = new Promise<any>((resolve, reject) => {
        const { purchaseUpdatedListener, purchaseErrorListener } = IAPModule;

        // Critical null check - prevent NativeEventEmitter crash on iOS
        if (!purchaseUpdatedListener || !purchaseErrorListener) {
          reject(new Error('IAP event listeners not available - products may not be configured in the App Store'));
          return;
        }

        // Listen for successful purchase
        const successListener = purchaseUpdatedListener((purchase: any) => {
          console.log('✅ Purchase updated event:', purchase);
          Alert.alert('Debug: Purchase Event', `Received purchase for ${purchase?.productId}`);

          if (purchase?.productId === productId) {
            resolve(purchase);
          }
        });

        // Listen for purchase errors
        const errorListener = purchaseErrorListener((error: any) => {
          console.log('❌ Purchase error event:', error);
          Alert.alert('Debug: Purchase Error Event', `Error: ${error?.message || 'Unknown'}`);
          reject(error);
        });

        // Store listeners to clean up later
        this.purchaseUpdateListener = successListener;
        this.purchaseErrorListener = errorListener;

        // Timeout after 10 minutes (for slow test cards and delayed payments)
        setTimeout(() => {
          reject(new Error('Purchase timeout - no response after 10 minutes'));
        }, 600000);
      });

      // expo-iap 3.x requires platform-specific request structure
      try {
        await requestPurchase({
          request: {
            ios: { sku: productId },
            android: { skus: [productId] }
          },
          type: 'inapp'
        });

        Alert.alert('Debug: Request Sent', 'Purchase request sent, waiting for event...');
      } catch (requestError) {
        console.error('❌ requestPurchase failed:', requestError);
        Alert.alert('Debug: Request Failed', `Failed to request purchase: ${requestError}`);
        throw new Error(`Failed to initiate purchase: ${requestError}`);
      }

      // Wait for purchase event
      const purchase = await purchasePromise;

      // Clean up listeners
      if (this.purchaseUpdateListener) {
        this.purchaseUpdateListener.remove();
        this.purchaseUpdateListener = null;
      }
      if (this.purchaseErrorListener) {
        this.purchaseErrorListener.remove();
        this.purchaseErrorListener = null;
      }

      Alert.alert('Debug: Purchase Received', `Got purchase: ${purchase?.productId}`);

      if (purchase) {
        Alert.alert('Debug: Validating', 'Purchase received, validating with backend...');

        // Validate purchase with backend
        const validationResult = await this.validatePurchase(purchase, userId);

        if (validationResult.success) {
          if (validationResult.pending) {
            // DO NOT finish transaction for pending purchases
            // Let it remain open so processPendingPurchases can finish it later when app foregrounds
            Alert.alert('✅ PENDING - NOT FINISHING', 'Purchase is pending. Transaction left open for webhook to complete.');
            console.log('⏳ Pending purchase - transaction NOT finished, will be completed by processPendingPurchases when app foregrounds');

            return { success: true, pending: true };
          } else {
            // Instant purchase - finish immediately
            Alert.alert('Debug: Validation Success', 'Backend validated purchase successfully');
            await finishTransaction({ purchase, isConsumable: true });
            console.log('✅ Purchase completed and validated');
            Alert.alert('Debug: Transaction Finished', 'Purchase flow complete!');

            // Emit event to show purchase complete modal
            purchaseEvents.emit('purchaseCompleted', purchase.productId);

            return { success: true, pending: false };
          }
        } else {
          Alert.alert('Debug: Validation Failed', 'Backend rejected the purchase');
          // Failed validation - still finish the transaction to prevent stuck purchases
          await finishTransaction({ purchase, isConsumable: true });
          console.error('❌ Purchase validation failed');
          return { success: false, pending: false };
        }
      } else {
        Alert.alert('Debug: No Purchase', 'Purchase was null/undefined - user likely canceled');
        console.log('User canceled purchase or purchase failed');
        return { success: false, pending: false };
      }
    } catch (error: any) {
      console.error('❌ Purchase error:', error);

      // Log detailed error info for debugging
      const errorDetails = {
        message: error?.message || 'Unknown error',
        code: error?.code,
        stack: error?.stack,
        fullError: JSON.stringify(error, Object.getOwnPropertyNames(error)),
      };
      console.error('📊 Error details:', errorDetails);

      // User canceled purchase
      if (error?.code === 'E_USER_CANCELLED') {
        console.log('User canceled purchase');
        Alert.alert('Debug: User Canceled', 'User canceled the purchase');
        return { success: false, pending: false };
      }

      // Show detailed error alert
      Alert.alert(
        'Debug: Purchase Error',
        `Message: ${error?.message || 'Unknown'}\n\nCode: ${error?.code || 'none'}\n\nType: ${error?.constructor?.name || 'unknown'}\n\nFull: ${JSON.stringify(error, Object.getOwnPropertyNames(error)).substring(0, 200)}`
      );

      return { success: false, pending: false };
    }
  }

  /**
   * Validate purchase with Firebase Cloud Function
   */
  private async validatePurchase(purchase: any, userId: string): Promise<{ success: boolean; pending: boolean }> {
    try {
      const validatePurchaseFn = httpsCallable(functions, 'validatePurchase');

      // Safely determine platform
      const platformOS = Platform?.OS || 'android';
      const platform = platformOS === 'ios' ? 'ios' : 'android';

      // Get receipt from purchase
      const receipt = platformOS === 'ios'
        ? purchase.transactionReceipt
        : purchase.purchaseToken;

      const result = await validatePurchaseFn({
        userId,
        productId: purchase.productId,
        receipt,
        platform,
        packageName: platformOS === 'android' ? 'com.fidgettax.app' : undefined,
      });

      const data = result.data as { success: boolean; pending?: boolean; tapsAdded?: number; newBalance?: number; message?: string; error?: string };

      Alert.alert('DEBUG: Full Backend Response', JSON.stringify(data, null, 2));

      if (data.success && data.pending) {
        console.log(`⏳ Purchase pending: ${data.message}`);
        Alert.alert('✅ PENDING ACCEPTED', `Backend accepted pending purchase. Webhook will add taps.`);
        return { success: true, pending: true };
      } else if (data.success) {
        console.log(`✅ Purchase validated: +${data.tapsAdded} taps, new balance: ${data.newBalance}`);
        Alert.alert('✅ INSTANT SUCCESS', `Purchase completed: +${data.tapsAdded} taps`);
        return { success: true, pending: false };
      } else {
        console.error('❌ Purchase validation error:', data.error);
        Alert.alert('❌ BACKEND REJECTED', `Error: ${data.error || 'unknown'}`);
        return { success: false, pending: false };
      }
    } catch (error) {
      console.error('❌ Error validating purchase:', error);
      const errorMsg = error instanceof Error ? error.message : JSON.stringify(error);
      Alert.alert('❌ EXCEPTION CAUGHT', `validatePurchase threw error: ${errorMsg.substring(0, 100)}`);
      return { success: false, pending: false };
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
