import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

admin.initializeApp();

const db = admin.firestore();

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
  const { tapsToAdd, clientTimestamp } = data;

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
    const lastTapAt = userData.lastTapAt?.toDate() || new Date(0);
    const timeSinceLastTap = Date.now() - lastTapAt.getTime();
    const maxTapsPerSecond = 10;
    const expectedMaxTaps = Math.ceil((timeSinceLastTap / 1000) * maxTapsPerSecond) + 10;

    if (tapsToAdd > expectedMaxTaps && timeSinceLastTap < 60000) {
      throw new functions.https.HttpsError(
        'failed-precondition',
        'Tap rate too high. Possible cheating detected.'
      );
    }

    // Check if user has sufficient balance
    const currentBalance = userData.currentBalance || 0;
    if (currentBalance < tapsToAdd) {
      throw new functions.https.HttpsError(
        'failed-precondition',
        'Insufficient balance'
      );
    }

    // Update user document
    await userRef.update({
      totalTaps: admin.firestore.FieldValue.increment(tapsToAdd),
      weeklyTaps: admin.firestore.FieldValue.increment(tapsToAdd),
      currentBalance: admin.firestore.FieldValue.increment(-tapsToAdd),
      totalSpentCents: admin.firestore.FieldValue.increment(tapsToAdd),
      lastTapAt: admin.firestore.FieldValue.serverTimestamp(),
      lastSyncedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Update leaderboard
    await updateLeaderboardForUser(userId);

    // Get updated data
    const updatedDoc = await userRef.get();
    const updatedData = updatedDoc.data()!;

    return {
      success: true,
      newBalance: updatedData.currentBalance,
      newTotalTaps: updatedData.totalTaps,
    };
  } catch (error: any) {
    console.error('Error syncing taps:', error);
    throw new functions.https.HttpsError('internal', error.message || 'Failed to sync taps');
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

    // Check for duplicate purchases
    const purchasesRef = db.collection('users').doc(userId).collection('purchases');
    const existingPurchase = await purchasesRef.where('receipt', '==', receipt).get();

    if (!existingPurchase.empty) {
      throw new functions.https.HttpsError('already-exists', 'Purchase already processed');
    }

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

    // Update user balance
    const userRef = db.collection('users').doc(userId);
    await userRef.update({
      currentBalance: admin.firestore.FieldValue.increment(product.taps),
      totalSpentCents: admin.firestore.FieldValue.increment(product.priceCents),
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
  } catch (error: any) {
    console.error('Error validating purchase:', error);
    throw new functions.https.HttpsError('internal', error.message || 'Failed to validate purchase');
  }
});

/**
 * Update leaderboard when user data changes
 */
export const onUserUpdate = functions.firestore
  .document('users/{userId}')
  .onUpdate(async (change, context) => {
    const userId = context.params.userId;
    await updateLeaderboardForUser(userId);
  });

/**
 * Helper function to update leaderboard for a user
 */
async function updateLeaderboardForUser(userId: string): Promise<void> {
  const userDoc = await db.collection('users').doc(userId).get();

  if (!userDoc.exists) {
    return;
  }

  const userData = userDoc.data()!;

  const leaderboardEntry = {
    userId,
    displayName: userData.displayName,
    totalTaps: userData.totalTaps || 0,
    totalSpent: userData.totalSpentCents || 0,
    weeklyTaps: userData.weeklyTaps || 0,
    lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
  };

  // Update all-time taps leaderboard
  await db.collection('leaderboards').doc('allTimeTaps').set({
    entries: admin.firestore.FieldValue.arrayUnion(leaderboardEntry),
  }, { merge: true });

  // Update all-time spent leaderboard
  await db.collection('leaderboards').doc('allTimeSpent').set({
    entries: admin.firestore.FieldValue.arrayUnion(leaderboardEntry),
  }, { merge: true });

  // Update weekly leaderboard
  const weekId = getWeekId();
  await db.collection('leaderboards').doc('weekly').collection(weekId).doc(userId).set({
    ...leaderboardEntry,
    weekId,
  }, { merge: true });
}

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
  .onRun(async (context) => {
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
export const getLeaderboard = functions.https.onCall(async (data, context) => {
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
  } catch (error: any) {
    console.error('Error getting leaderboard:', error);
    throw new functions.https.HttpsError('internal', 'Failed to get leaderboard');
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
  } catch (error: any) {
    console.error('Error getting user rank:', error);
    throw new functions.https.HttpsError('internal', 'Failed to get user rank');
  }
});
