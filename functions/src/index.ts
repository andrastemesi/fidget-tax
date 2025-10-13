import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

admin.initializeApp();

const db = admin.firestore();

/**
 * Helper to safely convert Firestore timestamps to Date
 */
function toDate(value: unknown): Date {
  if (!value) return new Date(0);
  if (value instanceof Date) return value;
  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof (value as {toDate: () => Date}).toDate === "function"
  ) {
    return (value as {toDate: () => Date}).toDate();
  }
  if (
    typeof value === "object" &&
    value !== null &&
    "_seconds" in value &&
    typeof (value as {_seconds: number})._seconds === "number"
  ) {
    return new Date((value as {_seconds: number})._seconds * 1000);
  }
  if (typeof value === "string") return new Date(value);
  if (typeof value === "number") return new Date(value);
  return new Date(0);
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
  const { tapsToAdd } = data;

  // Validate input
  if (typeof tapsToAdd !== 'number' || tapsToAdd <= 0 || tapsToAdd > 1000) {
    throw new functions.https.HttpsError('invalid-argument', 'Invalid tap count');
  }

  try {
    const userRef = db.collection('users').doc(userId);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      throw new functions.https.HttpsError('not-found', 'User not found');
    }

    const userData = userDoc.data()!;

    // Rate limiting: Check if taps are reasonable based on time
    const lastTapAt = toDate(userData.lastTapAt);
    const timeSinceLastTap = Date.now() - lastTapAt.getTime();
    const maxTapsPerSecond = 10;
    const expectedMaxTaps = Math.ceil((timeSinceLastTap / 1000) * maxTapsPerSecond) + 10;

    if (tapsToAdd > expectedMaxTaps && timeSinceLastTap < 60000) {
      throw new functions.https.HttpsError(
        'failed-precondition',
        'Tap rate too high. Possible cheating detected.'
      );
    }

    // Server is source of truth for balance
    const currentBalance = userData.currentBalance || 0;

    // Validate user has sufficient balance
    if (currentBalance < tapsToAdd) {
      throw new functions.https.HttpsError(
        'failed-precondition',
        `Insufficient balance. You have ${currentBalance} taps, but tried to use ${tapsToAdd}. Purchase more taps!`
      );
    }

    // Deduct balance and update stats (server-authoritative)
    await userRef.update({
      currentBalance: admin.firestore.FieldValue.increment(-tapsToAdd),
      totalTaps: admin.firestore.FieldValue.increment(tapsToAdd),
      weeklyTaps: admin.firestore.FieldValue.increment(tapsToAdd),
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
      newWeeklyTaps: userData.weeklyTaps + tapsToAdd,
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
  const { productId, receipt, platform } = data;

  // Validate input
  if (!productId || !receipt || !platform) {
    throw new functions.https.HttpsError('invalid-argument', 'Missing required fields');
  }

  try {
    // In production, validate receipt with Apple/Google
    // For now, we'll do basic validation based on productId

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

    // TODO: In production, validate receipt with:
    // - iOS: verifyReceipt with Apple's API
    // - Android: Google Play Developer API

    // Check for duplicate purchases (skip for dev mode)
    const isDev = platform === 'dev' || receipt.startsWith('dev-mode-');
    const purchasesRef = db.collection('users').doc(userId).collection('purchases');

    if (!isDev) {
      const existingPurchase = await purchasesRef.where('receipt', '==', receipt).get();

      if (!existingPurchase.empty) {
        throw new functions.https.HttpsError('already-exists', 'Purchase already processed');
      }
    }

    console.log(`💰 Processing ${isDev ? 'DEV' : 'PROD'} purchase: ${productId} for user ${userId}`);

    // Create purchase record
    const purchaseId = `${userId}_${Date.now()}`;
    await purchasesRef.doc(purchaseId).set({
      productId,
      tapsAdded: product.taps,
      priceCents: product.priceCents,
      purchasedAt: admin.firestore.FieldValue.serverTimestamp(),
      receipt: receipt,
      platform,
    });

    // Update user balance (only add taps, don't increment totalSpentCents)
    // totalSpentCents tracks money wasted on tapping, not purchases
    const userRef = db.collection('users').doc(userId);
    await userRef.update({
      currentBalance: admin.firestore.FieldValue.increment(product.taps),
      lastSyncedAt: admin.firestore.FieldValue.serverTimestamp(),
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
 * Get current week ID (YYYY-WXX format)
 */
function getWeekId(): string {
  const now = new Date();
  const yearStart = new Date(now.getFullYear(), 0, 1);
  const weekNum = Math.ceil(((now.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${now.getFullYear()}-W${weekNum.toString().padStart(2, '0')}`;
}

/**
 * Scheduled function to reset weekly leaderboard
 * Runs every Monday at 00:00 UTC
 */
export const resetWeeklyLeaderboard = functions.pubsub
  .schedule('0 0 * * 1')
  .timeZone('UTC')
  .onRun(async () => {
    console.log('Resetting weekly leaderboard...');

    // Reset weeklyTaps for all users
    const usersRef = db.collection('users');
    const snapshot = await usersRef.get();

    const batch = db.batch();
    snapshot.docs.forEach((doc) => {
      batch.update(doc.ref, { weeklyTaps: 0 });
    });

    await batch.commit();

    console.log(`Reset weekly taps for ${snapshot.size} users`);
    return null;
  });

/**
 * Get top leaderboard entries
 */
export const getLeaderboard = functions.https.onCall(async (data) => {
  const { type, limit = 100 } = data;

  try {
    let query;

    if (type === 'weekly') {
      const weekId = getWeekId();
      query = db.collection('leaderboards')
        .doc('weekly')
        .collection(weekId)
        .orderBy('weeklyTaps', 'desc')
        .limit(limit);
    } else if (type === 'allTimeSpent') {
      query = db.collection('users')
        .orderBy('totalSpentCents', 'desc')
        .limit(limit);
    } else {
      // Default: allTimeTaps
      query = db.collection('users')
        .orderBy('totalTaps', 'desc')
        .limit(limit);
    }

    const snapshot = await query.get();
    const entries = snapshot.docs.map((doc, index) => ({
      rank: index + 1,
      userId: doc.id,
      ...doc.data(),
    }));

    return { entries };
  } catch (error: unknown) {
    console.error('Error getting leaderboard:', error);
    throw new functions.https.HttpsError('internal', 'Failed to get leaderboard');
  }
});

/**
 * Get total number of users
 */
export const getTotalUsers = functions.https.onCall(async () => {
  try {
    const usersSnapshot = await db.collection('users').count().get();
    return {
      totalUsers: usersSnapshot.data().count,
    };
  } catch (error: unknown) {
    console.error('Error getting total users:', error);
    throw new functions.https.HttpsError('internal', 'Failed to get total users');
  }
});

/**
 * Get user rank
 */
export const getUserRank = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const userId = context.auth.uid;
  const { type = 'allTimeTaps' } = data;

  try {
    const userDoc = await db.collection('users').doc(userId).get();
    if (!userDoc.exists) {
      return { rank: null };
    }

    const userData = userDoc.data()!;
    let fieldName: string;
    let userValue: number;

    if (type === 'weekly') {
      fieldName = 'weeklyTaps';
      userValue = userData.weeklyTaps || 0;
    } else if (type === 'allTimeSpent') {
      fieldName = 'totalSpentCents';
      userValue = userData.totalSpentCents || 0;
    } else {
      fieldName = 'totalTaps';
      userValue = userData.totalTaps || 0;
    }

    // Count how many users are ahead
    const higherUsers = await db.collection('users')
      .where(fieldName, '>', userValue)
      .count()
      .get();

    const rank = higherUsers.data().count + 1;

    return {
      rank,
      value: userValue,
    };
  } catch (error: unknown) {
    console.error('Error getting user rank:', error);
    throw new functions.https.HttpsError('internal', 'Failed to get user rank');
  }
});
