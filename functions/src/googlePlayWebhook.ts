import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import fetch from 'node-fetch';
import { GoogleAuth } from 'google-auth-library';

/**
 * Google Play Real-time Developer Notification Types
 * https://developer.android.com/google/play/billing/rtdn-reference
 *
 * Note: One-time products and subscriptions use different notification type values
 * One-time products: 1 = purchased, 2 = canceled
 * Subscriptions: 1-13 (various subscription lifecycle events)
 */

// Get Firestore instance (admin is initialized in index.ts)
const getDb = () => admin.firestore();

interface GooglePlayNotification {
  version: string;
  packageName: string;
  eventTimeMillis: string;
  oneTimeProductNotification?: {
    version: string;
    notificationType: number;
    purchaseToken: string;
    sku: string;
  };
  subscriptionNotification?: {
    version: string;
    notificationType: number;
    purchaseToken: string;
    subscriptionId: string;
  };
  testNotification?: {
    version: string;
  };
}

/**
 * Product configuration (matches validatePurchase in index.ts)
 */
const PRODUCTS: Record<string, { taps: number; priceCents: number }> = {
  fidget_tax_100: { taps: 100, priceCents: 99 },
  fidget_tax_420: { taps: 420, priceCents: 420 },
  fidget_tax_1000: { taps: 1000, priceCents: 999 },
  fidget_tax_6969: { taps: 6969, priceCents: 6969 },
  fidget_tax_10000: { taps: 10000, priceCents: 9999 },
};

/**
 * Get Google OAuth2 access token using service account
 */
async function getGoogleAccessToken(): Promise<string> {
  const config = functions.config();
  const serviceAccount = config.android?.service_account || null;

  if (!serviceAccount) {
    throw new Error('Google service account not configured');
  }

  // Create GoogleAuth instance with service account credentials
  const auth = new GoogleAuth({
    credentials: serviceAccount,
    scopes: ['https://www.googleapis.com/auth/androidpublisher'],
  });

  // Get access token
  const client = await auth.getClient();
  const accessTokenResponse = await client.getAccessToken();

  if (!accessTokenResponse.token) {
    throw new Error('Failed to obtain access token from Google');
  }

  return accessTokenResponse.token;
}

/**
 * Get purchase details from Google Play Developer API
 */
async function getPurchaseDetails(
  packageName: string,
  productId: string,
  purchaseToken: string
): Promise<{
  purchaseState: number;
  acknowledgementState: number;
  consumptionState: number;
  orderId: string;
  obfuscatedExternalAccountId?: string;
} | null> {
  try {
    const accessToken = await getGoogleAccessToken();
    const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/purchases/products/${productId}/tokens/${purchaseToken}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      console.error(`❌ Failed to get purchase details: ${response.status} ${response.statusText}`);
      return null;
    }

    return await response.json() as {
      purchaseState: number;
      acknowledgementState: number;
      consumptionState: number;
      orderId: string;
      obfuscatedExternalAccountId?: string;
    };
  } catch (error) {
    console.error('❌ Error getting purchase details:', error);
    return null;
  }
}

/**
 * Consume a purchase via Google Play Developer API
 * This also acknowledges the purchase, preventing automatic refunds
 */
async function consumePurchase(
  packageName: string,
  productId: string,
  purchaseToken: string
): Promise<boolean> {
  try {
    const accessToken = await getGoogleAccessToken();
    const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/purchases/products/${productId}/tokens/${purchaseToken}:consume`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`❌ Failed to consume purchase: ${response.status} ${response.statusText}`, errorText);
      return false;
    }

    console.log('✅ Purchase consumed successfully (acknowledged with Google Play)');
    return true;
  } catch (error) {
    console.error('❌ Error consuming purchase:', error);
    return false;
  }
}

/**
 * Google Play Real-time Developer Notifications Handler
 * Triggered by Pub/Sub topic: play-billing-notifications
 */
export const handleGooglePlayNotification = functions.pubsub
  .topic('play-billing-notifications')
  .onPublish(async (message: functions.pubsub.Message) => {
    try {
      console.log('📨 Received Google Play notification');

      // Decode the Pub/Sub message
      const data = message.data ? Buffer.from(message.data, 'base64').toString() : '{}';
      const notification: GooglePlayNotification = JSON.parse(data);

      console.log('📦 Notification:', JSON.stringify(notification, null, 2));

      // Handle test notifications
      if (notification.testNotification) {
        console.log('✅ Test notification received successfully');
        return;
      }

      // Handle one-time product purchases
      if (notification.oneTimeProductNotification) {
        await handleOneTimeProductNotification(
          notification.packageName,
          notification.oneTimeProductNotification
        );
        return;
      }

      // Handle subscription notifications (not used yet, but ready for future)
      if (notification.subscriptionNotification) {
        console.log('📋 Subscription notification (not implemented yet)');
        return;
      }

      console.warn('⚠️ Unknown notification type');
    } catch (error) {
      console.error('❌ Error processing Google Play notification:', error);
      throw error; // Re-throw to trigger Pub/Sub retry
    }
  });

/**
 * Handle one-time product purchase notifications
 */
async function handleOneTimeProductNotification(
  packageName: string,
  notification: {
    notificationType: number;
    purchaseToken: string;
    sku: string;
  }
): Promise<void> {
  const { notificationType, purchaseToken, sku } = notification;

  console.log(`🛒 One-time product notification: ${sku}, type: ${notificationType}`);

  // Type 1 = Purchase confirmed
  if (notificationType === 1) {
    await handlePurchaseConfirmed(packageName, sku, purchaseToken);
    return;
  }

  // Type 2 = Purchase canceled/voided
  if (notificationType === 2) {
    await handlePurchaseCanceled(packageName, sku, purchaseToken);
    return;
  }

  console.warn(`⚠️ Unknown one-time product notification type: ${notificationType}`);
}

/**
 * Handle purchase confirmation (the main fix for slow cards!)
 */
async function handlePurchaseConfirmed(
  packageName: string,
  productId: string,
  purchaseToken: string
): Promise<void> {
  try {
    console.log(`✅ Purchase confirmed: ${productId}, token: ${purchaseToken.substring(0, 20)}...`);

    // Find pending purchase by purchaseToken (receipt)
    const db = getDb();
    const pendingPurchasesQuery = await db
      .collectionGroup('pendingPurchases')
      .where('receipt', '==', purchaseToken)
      .where('status', '==', 'pending')
      .limit(1)
      .get();

    let userId: string;
    let pendingPurchaseDoc: FirebaseFirestore.QueryDocumentSnapshot | null = null;

    if (pendingPurchasesQuery.empty) {
      console.log('ℹ️ No pending purchase found - attempting fallback via obfuscatedAccountId');

      // First check if purchase already completed
      const existingPurchaseQuery = await db
        .collectionGroup('purchases')
        .where('receipt', '==', purchaseToken)
        .limit(1)
        .get();

      if (!existingPurchaseQuery.empty) {
        console.log('✅ Purchase already completed, skipping');
        return;
      }

      // Get purchase details to extract userId from obfuscatedAccountId
      const purchaseDetails = await getPurchaseDetails(packageName, productId, purchaseToken);

      if (!purchaseDetails?.obfuscatedExternalAccountId) {
        console.error('❌ Cannot complete purchase: no pending purchase and no obfuscatedAccountId');
        console.error('⚠️ User must reopen app to sync purchase');
        return;
      }

      userId = purchaseDetails.obfuscatedExternalAccountId;
      console.log(`✅ Found userId from obfuscatedAccountId: ${userId}`);
    } else {
      pendingPurchaseDoc = pendingPurchasesQuery.docs[0];
      const pendingPurchase = pendingPurchaseDoc.data();
      userId = pendingPurchase.userId;

      console.log(`🔄 Completing pending purchase for user: ${userId}`);

      // Verify product matches
      if (pendingPurchase.productId !== productId) {
        console.error(
          `❌ Product ID mismatch: expected ${pendingPurchase.productId}, got ${productId}`
        );
        return;
      }
    }

    // Get product details
    const product = PRODUCTS[productId];
    if (!product) {
      console.error(`❌ Unknown product ID: ${productId}`);
      return;
    }
    const userRef = db.collection('users').doc(userId);

    // Create purchase record in user's purchases collection
    const purchaseId = `${userId}_${Date.now()}`;
    const purchasesRef = db.collection('users').doc(userId).collection('purchases');

    // Get purchase details to obtain the orderId (transactionId)
    const purchaseDetails = await getPurchaseDetails(packageName, productId, purchaseToken);
    const orderId = purchaseDetails?.orderId;

    // Use transaction to ensure atomicity
    await db.runTransaction(async (transaction) => {
      // Check if already completed using BOTH receipt AND transactionId (prevent double-crediting)
      // This prevents race condition with validatePurchase
      const existingByReceipt = await transaction.get(
        purchasesRef.where('receipt', '==', purchaseToken).limit(1)
      );

      if (!existingByReceipt.empty) {
        console.log('ℹ️ Purchase already completed (found by receipt), skipping');
        return;
      }

      // Also check by transactionId (orderId) if available
      if (orderId) {
        const existingByTxnId = await transaction.get(
          purchasesRef.where('transactionId', '==', orderId).limit(1)
        );

        if (!existingByTxnId.empty) {
          console.log('ℹ️ Purchase already completed (found by transactionId), skipping');
          return;
        }
      }

      // Create purchase record with BOTH receipt AND transactionId
      transaction.set(purchasesRef.doc(purchaseId), {
        productId,
        tapsAdded: product.taps,
        priceCents: product.priceCents,
        purchasedAt: admin.firestore.FieldValue.serverTimestamp(),
        receipt: purchaseToken,
        transactionId: orderId, // Store orderId for cross-checking with validatePurchase
        platform: 'android',
        completedViaWebhook: true,
      });

      // Add taps to user balance
      transaction.update(userRef, {
        currentBalance: admin.firestore.FieldValue.increment(product.taps),
        lastSyncedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      // Mark pending purchase as completed (if it exists)
      if (pendingPurchaseDoc) {
        transaction.update(pendingPurchaseDoc.ref, {
          status: 'completed',
          completedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    });

    console.log(`✅ Purchase completed via webhook: +${product.taps} taps for user ${userId}`);

    // CRITICAL: Consume the purchase with Google Play to prevent automatic refund
    // This must happen after crediting the balance to ensure we don't lose money
    console.log('🔄 Consuming purchase with Google Play API...');

    // Verify the purchase state before consuming (reuse purchaseDetails from earlier)
    if (!purchaseDetails) {
      console.error('❌ Could not get purchase details - unable to consume purchase');
      console.error('⚠️ WARNING: Purchase may be refunded after 3 days if not acknowledged!');
      return;
    }

    // Check purchase state: 0 = PURCHASED, 1 = CANCELED, 2 = PENDING
    if (purchaseDetails.purchaseState !== 0) {
      console.log(`ℹ️ Purchase state is ${purchaseDetails.purchaseState} (not PURCHASED), skipping consumption`);
      return;
    }

    // Check if already acknowledged: 0 = YET_TO_BE_ACKNOWLEDGED, 1 = ACKNOWLEDGED
    if (purchaseDetails.acknowledgementState === 1) {
      console.log('ℹ️ Purchase already acknowledged, skipping consumption');
      return;
    }

    // Consume the purchase (this also acknowledges it)
    const consumed = await consumePurchase(packageName, productId, purchaseToken);

    if (consumed) {
      console.log('✅ Purchase successfully consumed and acknowledged - no refund will occur');
    } else {
      console.error('❌ CRITICAL: Failed to consume purchase - refund may occur after 3 days!');
      console.error('⚠️ Manual intervention required: acknowledge purchase manually in Google Play Console');
    }
  } catch (error) {
    console.error('❌ Error handling purchase confirmation:', error);
    throw error;
  }
}

/**
 * Handle purchase cancellation/void (bonus feature)
 */
async function handlePurchaseCanceled(
  packageName: string,
  productId: string,
  purchaseToken: string
): Promise<void> {
  try {
    console.log(`❌ Purchase canceled/voided: ${productId}`);

    // Find completed purchase by token
    const db = getDb();
    const purchasesQuery = await db
      .collectionGroup('purchases')
      .where('receipt', '==', purchaseToken)
      .limit(1)
      .get();

    if (purchasesQuery.empty) {
      console.log('ℹ️ No completed purchase found to void');
      return;
    }

    const purchaseDoc = purchasesQuery.docs[0];
    const purchase = purchaseDoc.data();
    const userId = purchaseDoc.ref.parent.parent!.id;

    console.log(`⚠️ Voiding purchase for user: ${userId}, removing ${purchase.tapsAdded} taps`);

    // Deduct taps (don't let balance go negative)
    const userRef = db.collection('users').doc(userId);
    const userDoc = await userRef.get();
    const userData = userDoc.data();

    if (userData) {
      const currentBalance = userData.currentBalance || 0;
      const tapsToRemove = Math.min(currentBalance, purchase.tapsAdded);

      await userRef.update({
        currentBalance: admin.firestore.FieldValue.increment(-tapsToRemove),
      });

      // Mark purchase as voided
      await purchaseDoc.ref.update({
        voided: true,
        voidedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      console.log(`✅ Purchase voided: removed ${tapsToRemove} taps from user ${userId}`);
    }
  } catch (error) {
    console.error('❌ Error handling purchase cancellation:', error);
    throw error;
  }
}
