import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import * as crypto from 'crypto';
import fetch from 'node-fetch';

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
  appAccountToken?: string;  // UUID provided by app during purchase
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

    // Verify and decode the JWT payload using Apple's public keys
    // This ensures the notification actually came from Apple
    const payload = await verifyAndDecodeJWT(notification.signedPayload) as DecodedNotificationPayload;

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

    // Verify and decode transaction info
    const transactionInfo = await verifyAndDecodeJWT(payload.data.signedTransactionInfo) as DecodedTransactionInfo;
    const { productId, originalTransactionId, transactionId, appAccountToken } = transactionInfo;

    console.log(`🛒 Consumption request for: ${productId}, txn: ${originalTransactionId}`);

    // Find pending purchase by originalTransactionId (receipt)
    const db = getDb();
    const pendingPurchasesQuery = await db
      .collectionGroup('pendingPurchases')
      .where('receipt', '==', originalTransactionId)
      .where('status', '==', 'pending')
      .limit(1)
      .get();

    let userId: string;
    let pendingPurchaseDoc: FirebaseFirestore.QueryDocumentSnapshot | null = null;

    if (pendingPurchasesQuery.empty) {
      console.log('ℹ️ No pending purchase found - attempting fallback via appAccountToken');

      // First check if purchase already completed
      const existingPurchaseQuery = await db
        .collectionGroup('purchases')
        .where('receipt', '==', originalTransactionId)
        .limit(1)
        .get();

      if (!existingPurchaseQuery.empty) {
        console.log('✅ Purchase already completed, skipping');
        return;
      }

      // Use appAccountToken as userId fallback
      if (!appAccountToken) {
        console.error('❌ Cannot complete purchase: no pending purchase and no appAccountToken');
        console.error('⚠️ User must reopen app to sync purchase');
        return;
      }

      userId = appAccountToken;
      console.log(`✅ Found userId from appAccountToken: ${userId}`);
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

    // Use transaction to ensure atomicity
    await db.runTransaction(async (transaction) => {
      // Check if already completed using BOTH receipt AND transactionId (prevent double-crediting)
      // This prevents race condition with validatePurchase
      const existingByReceipt = await transaction.get(
        purchasesRef.where('receipt', '==', originalTransactionId).limit(1)
      );

      if (!existingByReceipt.empty) {
        console.log('ℹ️ Purchase already completed (found by receipt), skipping');
        return;
      }

      // Also check by transactionId
      const existingByTxnId = await transaction.get(
        purchasesRef.where('transactionId', '==', transactionId).limit(1)
      );

      if (!existingByTxnId.empty) {
        console.log('ℹ️ Purchase already completed (found by transactionId), skipping');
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

      // Mark pending purchase as completed (if it exists)
      if (pendingPurchaseDoc) {
        transaction.update(pendingPurchaseDoc.ref, {
          status: 'completed',
          completedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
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

    const transactionInfo = await verifyAndDecodeJWT(payload.data.signedTransactionInfo) as DecodedTransactionInfo;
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

// Apple JWK (JSON Web Key) format
interface AppleJWK {
  kty: string;
  kid: string;
  use: string;
  alg: string;
  crv: string;
  x: string;
  y: string;
}

// Cache for Apple's public keys (in-memory, per-instance)
let applePublicKeysCache: { keys: AppleJWK[]; expiresAt: number } | null = null;
const APPLE_KEYS_URL = 'https://appleid.apple.com/auth/keys';
const KEYS_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Fetch Apple's public keys for JWT verification
 * Keys are cached for 24 hours to avoid excessive API calls
 */
async function getApplePublicKeys(): Promise<AppleJWK[]> {
  const now = Date.now();

  // Return cached keys if still valid
  if (applePublicKeysCache && now < applePublicKeysCache.expiresAt) {
    console.log('✅ Using cached Apple public keys');
    return applePublicKeysCache.keys;
  }

  console.log('🔄 Fetching Apple public keys from', APPLE_KEYS_URL);

  try {
    const response = await fetch(APPLE_KEYS_URL);
    if (!response.ok) {
      throw new Error(`Failed to fetch Apple keys: ${response.statusText}`);
    }

    const data = (await response.json()) as { keys: AppleJWK[] };
    const keys = data.keys;

    // Cache the keys
    applePublicKeysCache = {
      keys,
      expiresAt: now + KEYS_CACHE_TTL,
    };

    console.log(`✅ Fetched ${keys.length} Apple public keys`);
    return keys;
  } catch (error) {
    console.error('❌ Error fetching Apple public keys:', error);
    throw error;
  }
}

/**
 * Verify and decode JWT using Apple's public keys
 * Verifies the signature to ensure the JWT came from Apple
 */
async function verifyAndDecodeJWT(token: string): Promise<DecodedNotificationPayload | DecodedTransactionInfo> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new Error('Invalid JWT format');
    }

    // Decode header to get key ID (kid)
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf-8'));
    const kid = header.kid;

    if (!kid) {
      throw new Error('JWT header missing kid (key ID)');
    }

    // Fetch Apple's public keys
    const appleKeys = await getApplePublicKeys();

    // Find the key matching the kid
    const key = appleKeys.find((k) => k.kid === kid);
    if (!key) {
      throw new Error(`No Apple public key found for kid: ${kid}`);
    }

    // Convert JWK to PEM format for crypto verification
    const publicKey = jwkToPem(key);

    // Verify signature
    const signatureValid = crypto.verify(
      header.alg === 'ES256' ? 'sha256' : 'sha512',
      Buffer.from(`${parts[0]}.${parts[1]}`),
      {
        key: publicKey,
        dsaEncoding: 'ieee-p1363', // Apple uses this encoding for ECDSA
      },
      Buffer.from(parts[2], 'base64url')
    );

    if (!signatureValid) {
      throw new Error('JWT signature verification failed');
    }

    console.log('✅ JWT signature verified successfully');

    // Decode the payload (second part)
    const payload = Buffer.from(parts[1], 'base64url').toString('utf-8');
    return JSON.parse(payload) as DecodedNotificationPayload | DecodedTransactionInfo;
  } catch (error) {
    console.error('❌ Error verifying JWT:', error);
    throw error;
  }
}

/**
 * Convert JWK (JSON Web Key) to PEM format
 * Apple uses EC (Elliptic Curve) keys
 */
function jwkToPem(jwk: AppleJWK): string {
  if (jwk.kty !== 'EC') {
    throw new Error(`Unsupported key type: ${jwk.kty}`);
  }

  if (jwk.crv !== 'P-256') {
    throw new Error(`Unsupported curve: ${jwk.crv}`);
  }

  // Convert base64url to base64
  const x = Buffer.from(jwk.x, 'base64url');
  const y = Buffer.from(jwk.y, 'base64url');

  // Create PEM format using Node.js crypto
  const publicKeyObject = crypto.createPublicKey({
    key: {
      kty: 'EC',
      crv: 'P-256',
      x: x.toString('base64'),
      y: y.toString('base64'),
    },
    format: 'jwk',
  });

  return publicKeyObject.export({ type: 'spki', format: 'pem' }) as string;
}
