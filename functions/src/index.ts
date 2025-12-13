import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { validateReceipt } from './receiptValidation';

admin.initializeApp();

// Export webhook handlers (must be after admin.initializeApp())
export { handleGooglePlayNotification } from './googlePlayWebhook';
export { handleAppleNotification } from './appleWebhook';

// Export user creation handler
export { createUser } from './createUser';

const db = admin.firestore();

/**
 * In-memory rate limiting store
 * NOTE: This is per-instance, not global across all Cloud Function instances.
 * Limits are set generously to account for multiple instances.
 */
interface RateLimitRecord {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitRecord>();

/**
 * Check rate limit for a user on a specific function
 * Throws HttpsError if limit exceeded
 */
function checkRateLimit(
  userId: string,
  functionName: string,
  maxCalls: number,
  windowMs: number
): void {
  const key = `${userId}:${functionName}`;
  const now = Date.now();
  const record = rateLimitStore.get(key);

  // No record or window expired - create new window
  if (!record || now > record.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  // Check if limit exceeded
  if (record.count >= maxCalls) {
    const minutesLeft = Math.ceil((record.resetAt - now) / 60000);
    throw new functions.https.HttpsError(
      'resource-exhausted',
      `Rate limit exceeded. Try again in ${minutesLeft} minute(s).`
    );
  }

  // Increment counter
  record.count++;
}

/**
 * Sync taps from client to server
 * Includes rate limiting and validation
 */
export const syncTaps = functions.https.onCall(async (data, context) => {
  // Ensure user is authenticated
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const userId = context.auth.uid;

  // Rate limit: 4000 calls per hour (per instance)
  checkRateLimit(userId, 'syncTaps', 4000, 60 * 60 * 1000);

  let { tapsToAdd } = data;

  // Validate input
  if (typeof tapsToAdd !== 'number' || !Number.isInteger(tapsToAdd) || tapsToAdd <= 0 || tapsToAdd > 1000) {
    throw new functions.https.HttpsError(
      'invalid-argument',
      'Invalid tap count: must be a positive integer between 1 and 1000'
    );
  }

  try {
    const userRef = db.collection('users').doc(userId);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      throw new functions.https.HttpsError('not-found', 'User not found');
    }

    const userData = userDoc.data()!;

    // Server is source of truth for balance
    const currentBalance = userData.currentBalance || 0;

    console.log(`[syncTaps] User: ${userId}, Requested: ${tapsToAdd}, Current balance: ${currentBalance}, Total taps: ${userData.totalTaps}`);

    // Validate user has sufficient balance
    if (currentBalance < tapsToAdd) {
      const spillover = tapsToAdd - currentBalance;

      // Allow spillovers of up to 3 taps - adjust to available balance
      if (spillover <= 3) {
        tapsToAdd = currentBalance;
      } else {
        console.warn(`[syncTaps] INSUFFICIENT BALANCE CHEAT - User: ${userId}, Has: ${currentBalance}, Needs: ${tapsToAdd}`);
        throw new functions.https.HttpsError(
          'failed-precondition',
          `Insufficient balance. You have ${currentBalance} taps, but tried to use ${tapsToAdd}. Purchase more taps!`
        );
      }
    }

    // Deduct balance and update stats (server-authoritative)
    await userRef.update({
      currentBalance: admin.firestore.FieldValue.increment(-tapsToAdd),
      totalTaps: admin.firestore.FieldValue.increment(tapsToAdd),
      totalSpentCents: admin.firestore.FieldValue.increment(tapsToAdd),
      lastTapAt: admin.firestore.FieldValue.serverTimestamp(),
      lastSyncedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Leaderboards query users collection directly, no separate update needed

    // Return updated values to client
    return {
      success: true,
      newBalance: currentBalance - tapsToAdd,
      newTotalTaps: userData.totalTaps + tapsToAdd,
      newTotalSpentCents: userData.totalSpentCents + tapsToAdd,
    };
  } catch (error: unknown) {
    console.error('Error syncing taps:', error);
    const message = error instanceof Error ? error.message : 'Failed to sync taps';
    throw new functions.https.HttpsError('internal', message);
  }
});

/**
 * Validate purchase and add taps
 */
export const validatePurchase = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const userId = context.auth.uid;

  // Rate limit: 200 calls per hour (per instance)
  checkRateLimit(userId, 'validatePurchase', 200, 60 * 60 * 1000);

  const { productId, receipt, platform, packageName } = data;

  console.log('📋 validatePurchase called:', {
    userId,
    productId,
    platform,
    hasReceipt: !!receipt,
    receiptType: receipt ? (receipt.startsWith('ey') && receipt.split('.').length === 3 ? 'JWS/JWT' : 'base64') : 'missing',
    receiptLength: receipt?.length || 0,
    receiptPreview: receipt ? receipt.substring(0, 50) + '...' : 'none',
  });

  // Validate input
  if (!productId || !receipt || !platform) {
    console.error('❌ Missing required fields:', { productId: !!productId, receipt: !!receipt, platform: !!platform });
    throw new functions.https.HttpsError('invalid-argument', 'Missing required fields');
  }

  try {
    // Product configuration (matches shop bundles)
    const products: Record<string, { taps: number; priceCents: number }> = {
      'fidget_tax_100': { taps: 100, priceCents: 99 },
      'fidget_tax_420': { taps: 420, priceCents: 420 },
      'fidget_tax_1000': { taps: 1000, priceCents: 999 },
      'fidget_tax_6969': { taps: 6969, priceCents: 6969 },
      'fidget_tax_10000': { taps: 10000, priceCents: 9999 },
    };

    const product = products[productId];
    if (!product) {
      console.error('❌ Invalid product ID:', productId);
      throw new functions.https.HttpsError('invalid-argument', 'Invalid product ID');
    }

    console.log('🔍 Validating receipt with platform:', platform);

    // Validate receipt with Apple/Google
    const validationResult = await validateReceipt(
      platform as 'ios' | 'android',
      receipt,
      productId,
      packageName
    );

    console.log('📊 Validation result:', {
      valid: validationResult.valid,
      pending: validationResult.pending,
      hasTransactionId: !!validationResult.transactionId,
      error: validationResult.error,
    });

    if (!validationResult.valid) {
      console.error(`❌ Receipt validation failed: ${validationResult.error}`);
      throw new functions.https.HttpsError(
        'failed-precondition',
        `Receipt validation failed: ${validationResult.error || 'Invalid receipt'}`
      );
    }

    console.log(`✅ Receipt validated: ${validationResult.transactionId || 'pending-no-txn-id-yet'}`);
    console.log(`📊 Validation result:`, JSON.stringify(validationResult));

    // Handle pending purchases (for slow payment processing)
    if (validationResult.pending) {
      console.log(`⏳ Purchase pending - storing for webhook completion`);
      console.log(`📦 Pending purchase details: productId=${productId}, userId=${userId}`);

      // Store pending purchase in user's subcollection
      const pendingPurchaseId = `pending_${userId}_${Date.now()}`;
      const pendingPurchasesRef = db.collection('users').doc(userId).collection('pendingPurchases');

      // Build pending purchase data (excluding undefined fields)
      const pendingPurchaseData: Record<string, unknown> = {
        userId,
        productId,
        receipt,
        platform,
        tapsToAdd: product.taps,
        priceCents: product.priceCents,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        status: 'pending',
      };

      // Only add optional fields if they're defined
      if (validationResult.purchaseToken) {
        pendingPurchaseData.purchaseToken = validationResult.purchaseToken;
      }
      if (validationResult.transactionId) {
        pendingPurchaseData.orderId = validationResult.transactionId;
      }
      if (packageName) {
        pendingPurchaseData.packageName = packageName;
      }

      await pendingPurchasesRef.doc(pendingPurchaseId).set(pendingPurchaseData);

      // Get current balance to return to client
      const userDoc = await db.collection('users').doc(userId).get();
      const currentBalance = userDoc.data()?.currentBalance || 0;

      const response = {
        success: true,
        pending: true,
        message: 'Purchase is being processed. Your taps will be added shortly.',
        tapsAdded: 0,
        newBalance: currentBalance,
      };

      console.log(`✅ Returning pending purchase response:`, JSON.stringify(response));
      return response;
    }

    const purchasesRef = db.collection('users').doc(userId).collection('purchases');
    const userRef = db.collection('users').doc(userId);

    console.log(`💰 Processing purchase: ${productId} for user ${userId}`);

    // Check if this transaction was previously stored as a pending purchase
    // If so, don't process it here - let the webhook complete it
    const pendingPurchasesRef = db.collection('users').doc(userId).collection('pendingPurchases');

    // Platform-specific query field:
    // - iOS: Use orderId (receipt is JWS token, 5000+ bytes, too large for queries)
    // - Android: Use receipt (orderId not available for pending purchases, receipt is ~100 bytes)
    let pendingQuery;
    if (platform === 'ios' && validationResult.transactionId) {
      pendingQuery = pendingPurchasesRef.where('orderId', '==', validationResult.transactionId);
    } else if (platform === 'android') {
      pendingQuery = pendingPurchasesRef.where('receipt', '==', receipt);
    } else {
      console.warn('⚠️ Cannot check pending purchases - no valid query field');
      pendingQuery = null;
    }

    if (pendingQuery) {
      const pendingPurchase = await pendingQuery
        .where('status', '==', 'pending')
        .limit(1)
        .get();

      if (!pendingPurchase.empty) {
        console.log('ℹ️ This purchase is still pending - will be completed by webhook');
        throw new functions.https.HttpsError(
          'failed-precondition',
          'Purchase is still being processed. Your taps will be added shortly.'
        );
      }

      // Also check if it was already completed via webhook
      const completedPendingPurchase = await pendingQuery
        .where('status', '==', 'completed')
        .limit(1)
        .get();

      if (!completedPendingPurchase.empty) {
        console.log('ℹ️ This purchase was already completed via webhook');
        throw new functions.https.HttpsError('already-exists', 'Purchase already processed');
      }
    }

    // Create purchase record
    const purchaseId = `${userId}_${Date.now()}`;

    // Use transaction to prevent race conditions and ensure atomicity
    await db.runTransaction(async (transaction) => {
      // Check for duplicate purchases using BOTH transactionId AND receipt (inside transaction for atomicity)
      // This prevents the race condition where validatePurchase and webhook both process the same purchase

      // Check by transactionId (if available)
      if (validationResult.transactionId) {
        const existingByTxnId = await transaction.get(
          purchasesRef.where('transactionId', '==', validationResult.transactionId).limit(1)
        );

        if (!existingByTxnId.empty) {
          console.log('ℹ️ Purchase already processed (duplicate transactionId), skipping');
          throw new functions.https.HttpsError('already-exists', 'Purchase already processed');
        }
      }

      // Check by receipt/purchaseToken
      // Note: For Android, receipt is the purchaseToken (safe to store, ~100-200 bytes)
      // For iOS, we use originalTransactionId from validationResult.purchaseToken (~50 bytes)
      const receiptToCheck = platform === 'ios' ? validationResult.purchaseToken : receipt;

      if (receiptToCheck) {
        const existingByReceipt = await transaction.get(
          purchasesRef.where('receipt', '==', receiptToCheck).limit(1)
        );

        if (!existingByReceipt.empty) {
          console.log('ℹ️ Purchase already processed (duplicate receipt), skipping');
          throw new functions.https.HttpsError('already-exists', 'Purchase already processed');
        }
      }

      // Create purchase record
      // Store both transactionId AND receipt (for Android) to enable duplicate checking from both directions
      const purchaseData: {
        productId: string;
        tapsAdded: number;
        priceCents: number;
        purchasedAt: admin.firestore.FieldValue;
        transactionId: string;
        platform: string;
        receipt?: string;
      } = {
        productId,
        tapsAdded: product.taps,
        priceCents: product.priceCents,
        purchasedAt: admin.firestore.FieldValue.serverTimestamp(),
        transactionId: validationResult.transactionId || receipt.substring(0, 100), // Use txn ID for StoreKit 2, fallback to truncated receipt
        platform,
      };

      // Store receipt/purchaseToken for duplicate detection
      // Android: Store purchaseToken (safe size, ~100-200 bytes)
      // iOS: Store originalTransactionId from validationResult.purchaseToken (safe size, ~50 bytes)
      // Note: Don't store the full iOS JWS token (5000+ bytes, too large)
      if (platform === 'android' && receipt) {
        purchaseData.receipt = receipt;
      } else if (platform === 'ios' && validationResult.purchaseToken) {
        purchaseData.receipt = validationResult.purchaseToken; // originalTransactionId
      }

      transaction.set(purchasesRef.doc(purchaseId), purchaseData);

      // Update user balance (only add taps, don't increment totalSpentCents)
      // totalSpentCents tracks money wasted on tapping, not purchases
      transaction.update(userRef, {
        currentBalance: admin.firestore.FieldValue.increment(product.taps),
        lastSyncedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });

    // Get updated balance
    const updatedDoc = await userRef.get();
    const updatedData = updatedDoc.data()!;

    return {
      success: true,
      tapsAdded: product.taps,
      newBalance: updatedData.currentBalance,
    };
  } catch (error: unknown) {
    console.error('Error validating purchase:', error);

    // Re-throw HttpsErrors directly to preserve error codes (e.g., 'already-exists' → 409)
    if (error instanceof functions.https.HttpsError) {
      throw error;
    }

    const message = error instanceof Error ? error.message : 'Failed to validate purchase';
    throw new functions.https.HttpsError('internal', message);
  }
});

/**
 * Claim free taps (Universal Basic Income)
 * Grant amount is dynamic based on total taps:
 * - < 100 total taps: 40 taps
 * - 100-999 total taps: 30 taps
 * - 1000+ total taps: 20 taps
 * Users can claim every 60 minutes
 */
export const claimTaps = functions.https.onCall(async (data, context) => {
  // 1. Authentication check
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const userId = context.auth.uid;

  // 2. Rate limit: 10 calls per hour (prevent spam)
  checkRateLimit(userId, 'claimTaps', 10, 60 * 60 * 1000);

  try {
    const userRef = db.collection('users').doc(userId);
    let tapsToGrant = 0;

    // 3. Use transaction to ensure atomic read-check-write
    await db.runTransaction(async (transaction) => {
      const userDoc = await transaction.get(userRef);

      if (!userDoc.exists) {
        throw new functions.https.HttpsError('not-found', 'User not found');
      }

      const userData = userDoc.data()!;
      const lastSuccessfulClaimTap = userData.lastSuccessfulClaimTap;
      const totalTaps = userData.totalTaps || 0;

      // 4. Check cooldown (60 minutes)
      const now = Date.now();
      const cooldownMs = 60 * 60 * 1000; // 60 minutes

      // Handle null (first-time claim) - allow immediately
      if (lastSuccessfulClaimTap !== null && lastSuccessfulClaimTap !== undefined) {
        const lastClaimMs = lastSuccessfulClaimTap.toMillis();
        const elapsedMs = now - lastClaimMs;

        if (elapsedMs < cooldownMs) {
          // Calculate time until next claim (in minutes)
          const remainingMs = cooldownMs - elapsedMs;
          const timeUntilNextClaim = Math.ceil(remainingMs / 60000); // Convert to minutes

          throw new functions.https.HttpsError(
            'failed-precondition',
            `Too soon. Next claim available in ${timeUntilNextClaim} minute(s).`,
            { timeUntilNextClaim }
          );
        }
      }

      // 5. Calculate grant amount based on total taps (server-driven)
      if (totalTaps < 100) {
        tapsToGrant = 40;
      } else if (totalTaps < 1000) {
        tapsToGrant = 30;
      } else {
        tapsToGrant = 20;
      }

      // 6. Grant taps - increment balance by calculated amount
      transaction.update(userRef, {
        currentBalance: admin.firestore.FieldValue.increment(tapsToGrant),
        lastSuccessfulClaimTap: admin.firestore.FieldValue.serverTimestamp(),
        lastSyncedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });

    // 7. Get updated balance after transaction
    const updatedDoc = await userRef.get();
    const updatedData = updatedDoc.data()!;

    console.log(`[claimTaps] User ${userId} claimed ${tapsToGrant} taps. New balance: ${updatedData.currentBalance}`);

    return {
      success: true,
      newBalance: updatedData.currentBalance,
      tapsAdded: tapsToGrant,
      timeUntilNextClaim: 0,
    };
  } catch (error: unknown) {
    console.error('Error claiming taps:', error);

    // Re-throw HttpsErrors directly to preserve error codes and details
    if (error instanceof functions.https.HttpsError) {
      throw error;
    }

    const message = error instanceof Error ? error.message : 'Failed to claim taps';
    throw new functions.https.HttpsError('internal', message);
  }
});

// Leaderboards query users collection directly - no separate documents needed

/**
 * Get leaderboard with current user rank and total users
 * Combines leaderboard entries, user rank, and total user count in one call
 */
export const getLeaderboard = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const userId = context.auth.uid;

  // Rate limit: 2000 calls per hour (per instance)
  checkRateLimit(userId, 'getLeaderboard', 2000, 60 * 60 * 1000);

  const { limit = 100 } = data;

  // Validate limit parameter
  if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1 || limit > 1000) {
    throw new functions.https.HttpsError(
      'invalid-argument',
      'Invalid limit: must be an integer between 1 and 1000'
    );
  }

  try {
    // Get top leaderboard entries
    const query = db.collection('users')
      .orderBy('totalTaps', 'desc')
      .limit(limit);

    const snapshot = await query.get();
    const entries = snapshot.docs.map((doc, index) => ({
      rank: index + 1,
      userId: doc.id,
      ...doc.data(),
    }));

    // Get current user's rank
    const userDoc = await db.collection('users').doc(userId).get();
    let currentUserRank = null;
    let currentUserValue = 0;
    let currentUserSpentCents = 0;

    if (userDoc.exists) {
      const userData = userDoc.data()!;
      currentUserValue = userData.totalTaps || 0;
      currentUserSpentCents = userData.totalSpentCents || 0;

      // Count how many users are ahead
      const higherUsers = await db.collection('users')
        .where('totalTaps', '>', currentUserValue)
        .count()
        .get();

      currentUserRank = higherUsers.data().count + 1;
    }

    // Get total users count
    const totalUsersSnapshot = await db.collection('users').count().get();
    const totalUsers = totalUsersSnapshot.data().count;

    return {
      entries,
      currentUserRank,
      currentUserValue,
      currentUserSpentCents,
      totalUsers,
    };
  } catch (error: unknown) {
    console.error('Error getting leaderboard:', error);
    throw new functions.https.HttpsError('internal', 'Failed to get leaderboard');
  }
});

// Note: getTotalUsers and getUserRank are deprecated.
// All leaderboard data is now returned by getLeaderboard() in one call.
