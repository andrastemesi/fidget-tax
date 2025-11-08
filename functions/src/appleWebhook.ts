import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

// Get Firestore instance (admin is initialized in index.ts)
const getDb = () => admin.firestore();

/**
 * Apple App Store Server Notifications (Version 2)
 * https://developer.apple.com/documentation/appstoreservernotifications
 *
 * Notification types:
 * - CONSUMPTION_REQUEST: Server asks if consumable should be delivered
 * - DID_RENEW: Subscription renewed
 * - REFUND: Transaction was refunded
 * - TEST: Test notification from App Store Connect
 */

/**
 * Product configuration (matches shop bundles)
 */
const PRODUCTS: Record<string, { taps: number; priceCents: number }> = {
  fidget_tax_100: { taps: 100, priceCents: 99 },
  fidget_tax_420: { taps: 420, priceCents: 420 },
  fidget_tax_1000: { taps: 1000, priceCents: 999 },
  fidget_tax_6969: { taps: 6969, priceCents: 6969 },
  fidget_tax_10000: { taps: 10000, priceCents: 9999 },
};

interface AppleNotification {
  signedPayload: string; // JWT token signed by Apple
}

interface DecodedNotificationPayload {
  notificationType: string;
  subtype?: string;
  notificationUUID?: string;
  data?: {
    appAppleId?: number;
    bundleId?: string;
    bundleVersion?: string;
    environment?: string;
    signedTransactionInfo?: string;
    signedRenewalInfo?: string;
  };
  version?: string;
  signedDate?: number;
}

interface DecodedTransactionInfo {
  transactionId: string;
  originalTransactionId: string;
  webOrderLineItemId?: string;
  bundleId: string;
  productId: string;
  subscriptionGroupIdentifier?: string;
  purchaseDate: number;
  originalPurchaseDate: number;
  expiresDate?: number;
  quantity: number;
  type: string;
  inAppOwnershipType: string;
  signedDate: number;
  environment: string;
  transactionReason?: string;
  storefront?: string;
  storefrontId?: string;
  price?: number;
  currency?: string;
}

/**
 * Apple App Store Server Notifications Handler
 * Receives HTTPS POST requests from Apple when purchase events occur
 */
export const handleAppleNotification = functions.https.onRequest(async (req, res) => {
  try {
    console.log('🍎 Received Apple notification');

    // Apple sends POST requests with JSON body
    if (req.method !== 'POST') {
      console.warn('⚠️ Non-POST request received');
      res.status(405).send('Method not allowed');
      return;
    }

    const notification: AppleNotification = req.body;

    if (!notification.signedPayload) {
      console.error('❌ Missing signedPayload in notification');
      res.status(400).send('Bad request');
      return;
    }

    // Decode the JWT payload (Apple signs it, we trust the HTTPS source)
    // In production, you should verify the signature using Apple's public key
    const payload = decodeJWT(notification.signedPayload) as DecodedNotificationPayload;

    console.log('📦 Notification type:', payload.notificationType);
    console.log('📦 Environment:', payload.data?.environment || 'unknown');

    // Handle different notification types
    switch (payload.notificationType) {
      case 'CONSUMPTION_REQUEST':
        // iOS 15+ - Server asks if consumable should be delivered
        // This is the main event for completing pending consumable purchases
        await handleConsumptionRequest(payload);
        break;

      case 'DID_RENEW':
      case 'SUBSCRIBED':
      case 'DID_CHANGE_RENEWAL_STATUS':
      case 'DID_CHANGE_RENEWAL_PREF':
      case 'EXPIRED':
      case 'GRACE_PERIOD_EXPIRED':
      case 'OFFER_REDEEMED':
      case 'PRICE_INCREASE':
      case 'REFUND':
        // Subscription events (not used for consumables, but ready for future)
        console.log('📋 Subscription/refund event:', payload.notificationType);
        if (payload.notificationType === 'REFUND') {
          await handleRefund(payload);
        }
        break;

      case 'TEST':
        console.log('✅ Test notification received successfully');
        break;

      default:
        console.log(`⚠️ Unhandled notification type: ${payload.notificationType}`);
    }

    // Always respond with 200 OK to acknowledge receipt
    res.status(200).send('OK');
  } catch (error) {
    console.error('❌ Error processing Apple notification:', error);
    // Still respond with 200 to prevent Apple from retrying
    res.status(200).send('Error logged');
  }
});

/**
 * Handle consumption request for consumable in-app purchases
 * This is sent when Apple wants to know if the consumable was delivered
 */
async function handleConsumptionRequest(payload: DecodedNotificationPayload): Promise<void> {
  try {
    if (!payload.data?.signedTransactionInfo) {
      console.error('❌ Missing transaction info in consumption request');
      return;
    }

    // Decode transaction info
    const transactionInfo = decodeJWT(payload.data.signedTransactionInfo) as DecodedTransactionInfo;
    const { productId, originalTransactionId, transactionId } = transactionInfo;

    console.log(`🛒 Consumption request for: ${productId}, txn: ${originalTransactionId}`);

    // Find pending purchase by originalTransactionId (receipt)
    const db = getDb();
    const pendingPurchasesQuery = await db
      .collectionGroup('pendingPurchases')
      .where('receipt', '==', originalTransactionId)
      .where('status', '==', 'pending')
      .limit(1)
      .get();

    if (pendingPurchasesQuery.empty) {
      console.log('ℹ️ No pending purchase found (may have been completed already or was instant)');
      return;
    }

    const pendingPurchaseDoc = pendingPurchasesQuery.docs[0];
    const pendingPurchase = pendingPurchaseDoc.data();

    console.log(`🔄 Completing pending purchase for user: ${pendingPurchase.userId}`);

    // Verify product matches
    if (pendingPurchase.productId !== productId) {
      console.error(
        `❌ Product ID mismatch: expected ${pendingPurchase.productId}, got ${productId}`
      );
      return;
    }

    // Get product details
    const product = PRODUCTS[productId];
    if (!product) {
      console.error(`❌ Unknown product ID: ${productId}`);
      return;
    }

    // Complete the purchase
    const userId = pendingPurchase.userId;
    const userRef = db.collection('users').doc(userId);

    // Create purchase record in user's purchases collection
    const purchaseId = `${userId}_${Date.now()}`;
    const purchasesRef = db.collection('users').doc(userId).collection('purchases');

    // Use transaction to ensure atomicity
    await db.runTransaction(async (transaction) => {
      // Check if already completed (prevent double-crediting)
      const existingPurchase = await transaction.get(
        purchasesRef.where('receipt', '==', originalTransactionId).limit(1)
      );

      if (!existingPurchase.empty) {
        console.log('ℹ️ Purchase already completed, skipping');
        return;
      }

      // Create purchase record
      transaction.set(purchasesRef.doc(purchaseId), {
        productId,
        tapsAdded: product.taps,
        priceCents: product.priceCents,
        purchasedAt: admin.firestore.FieldValue.serverTimestamp(),
        receipt: originalTransactionId,
        transactionId: transactionId,
        platform: 'ios',
        completedViaWebhook: true,
      });

      // Add taps to user balance
      transaction.update(userRef, {
        currentBalance: admin.firestore.FieldValue.increment(product.taps),
        lastSyncedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      // Mark pending purchase as completed
      transaction.update(pendingPurchaseDoc.ref, {
        status: 'completed',
        completedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });

    console.log(`✅ iOS purchase completed via webhook: +${product.taps} taps for user ${userId}`);
  } catch (error) {
    console.error('❌ Error handling consumption request:', error);
    throw error;
  }
}

/**
 * Handle refund notification (bonus feature)
 */
async function handleRefund(payload: DecodedNotificationPayload): Promise<void> {
  try {
    if (!payload.data?.signedTransactionInfo) {
      console.error('❌ Missing transaction info in refund notification');
      return;
    }

    const transactionInfo = decodeJWT(payload.data.signedTransactionInfo) as DecodedTransactionInfo;
    const { originalTransactionId, productId } = transactionInfo;

    console.log(`❌ Refund for transaction: ${originalTransactionId}, product: ${productId}`);

    const db = getDb();
    const purchasesQuery = await db
      .collectionGroup('purchases')
      .where('receipt', '==', originalTransactionId)
      .limit(1)
      .get();

    if (purchasesQuery.empty) {
      console.log('ℹ️ No completed purchase found to refund');
      return;
    }

    const purchaseDoc = purchasesQuery.docs[0];
    const purchase = purchaseDoc.data();
    const userId = purchaseDoc.ref.parent.parent!.id;

    console.log(`⚠️ Processing refund for user: ${userId}, removing ${purchase.tapsAdded} taps`);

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

      console.log(`✅ Refund processed: removed ${tapsToRemove} taps from user ${userId}`);
    }
  } catch (error) {
    console.error('❌ Error handling refund:', error);
    throw error;
  }
}

/**
 * Decode JWT payload without signature verification
 * In production, you should verify the signature using Apple's public key
 * from https://appleid.apple.com/auth/keys
 *
 * For now, we trust that the request came from Apple via HTTPS
 */
function decodeJWT(token: string): DecodedNotificationPayload | DecodedTransactionInfo {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new Error('Invalid JWT format');
    }

    // Decode the payload (second part)
    const payload = Buffer.from(parts[1], 'base64url').toString('utf-8');
    return JSON.parse(payload) as DecodedNotificationPayload | DecodedTransactionInfo;
  } catch (error) {
    console.error('❌ Error decoding JWT:', error);
    throw error;
  }
}
