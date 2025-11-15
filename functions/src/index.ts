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

  const { tapsToAdd } = data;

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
      console.warn(`[syncTaps] INSUFFICIENT BALANCE - User: ${userId}, Has: ${currentBalance}, Needs: ${tapsToAdd}`);
      throw new functions.https.HttpsError(
        'failed-precondition',
        `Insufficient balance. You have ${currentBalance} taps, but tried to use ${tapsToAdd}. Purchase more taps!`
      );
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

  // Validate input
  if (!productId || !receipt || !platform) {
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
      throw new functions.https.HttpsError('invalid-argument', 'Invalid product ID');
    }

    // Validate receipt with Apple/Google
    const validationResult = await validateReceipt(
      platform as 'ios' | 'android' | 'dev',
      receipt,
      productId,
      packageName
    );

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

    // Check for duplicate purchases (skip for dev mode)
    const isDev = platform === 'dev' || receipt.startsWith('dev-mode-');
    const purchasesRef = db.collection('users').doc(userId).collection('purchases');
    const userRef = db.collection('users').doc(userId);

    console.log(`💰 Processing ${isDev ? 'DEV' : 'PROD'} purchase: ${productId} for user ${userId}`);

    // Create purchase record
    const purchaseId = `${userId}_${Date.now()}`;

    // Use transaction to prevent race conditions and ensure atomicity
    await db.runTransaction(async (transaction) => {
      // Check for duplicate purchases (inside transaction for atomicity)
      if (!isDev) {
        const existingPurchase = await transaction.get(
          purchasesRef.where('receipt', '==', receipt).limit(1)
        );

        if (!existingPurchase.empty) {
          console.log('ℹ️ Purchase already processed, skipping');
          throw new functions.https.HttpsError('already-exists', 'Purchase already processed');
        }
      }

      // Create purchase record
      transaction.set(purchasesRef.doc(purchaseId), {
        productId,
        tapsAdded: product.taps,
        priceCents: product.priceCents,
        purchasedAt: admin.firestore.FieldValue.serverTimestamp(),
        receipt: receipt,
        platform,
      });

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
    const message = error instanceof Error ? error.message : 'Failed to validate purchase';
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
