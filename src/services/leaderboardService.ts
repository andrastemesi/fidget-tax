import { collection, query, orderBy, limit, getDocs, onSnapshot, doc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../config/firebase';
import { LeaderboardEntry, LeaderboardType } from '../types';

/**
 * Get leaderboard entries using Cloud Function
 */
export async function getLeaderboard(
  type: LeaderboardType,
  limitCount: number = 100
): Promise<LeaderboardEntry[]> {
  try {
    const getLeaderboardFn = httpsCallable(functions, 'getLeaderboard');
    const result = await getLeaderboardFn({ type, limit: limitCount });
    const data = result.data as { entries: any[] };

    return data.entries.map((entry, index) => ({
      userId: entry.userId,
      displayName: entry.displayName,
      totalTaps: entry.totalTaps || 0,
      totalSpent: entry.totalSpentCents || entry.totalSpent || 0,
      weeklyTaps: entry.weeklyTaps || 0,
      lastUpdated: entry.lastUpdated ? new Date(entry.lastUpdated) : new Date(),
      rank: index + 1,
    }));
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    throw error;
  }
}

/**
 * Get user's rank using Cloud Function
 */
export async function getUserRank(type: LeaderboardType): Promise<{ rank: number | null; value: number }> {
  try {
    const getUserRankFn = httpsCallable(functions, 'getUserRank');
    const result = await getUserRankFn({ type });
    const data = result.data as { rank: number | null; value: number };

    return {
      rank: data.rank,
      value: data.value || 0,
    };
  } catch (error) {
    console.error('Error fetching user rank:', error);
    return { rank: null, value: 0 };
  }
}

/**
 * Subscribe to real-time leaderboard updates
 */
export function subscribeToLeaderboard(
  type: LeaderboardType,
  limitCount: number = 100,
  callback: (entries: LeaderboardEntry[]) => void
): () => void {
  let unsubscribe: () => void;

  if (type === 'allTimeTaps') {
    const q = query(
      collection(db, 'users'),
      orderBy('totalTaps', 'desc'),
      limit(limitCount)
    );

    unsubscribe = onSnapshot(q, (snapshot) => {
      const entries: LeaderboardEntry[] = snapshot.docs.map((doc, index) => {
        const data = doc.data();
        return {
          userId: doc.id,
          displayName: data.displayName,
          totalTaps: data.totalTaps || 0,
          totalSpent: data.totalSpentCents || 0,
          weeklyTaps: data.weeklyTaps || 0,
          lastUpdated: data.lastUpdated?.toDate() || new Date(),
          rank: index + 1,
        };
      });
      callback(entries);
    });
  } else if (type === 'allTimeSpent') {
    const q = query(
      collection(db, 'users'),
      orderBy('totalSpentCents', 'desc'),
      limit(limitCount)
    );

    unsubscribe = onSnapshot(q, (snapshot) => {
      const entries: LeaderboardEntry[] = snapshot.docs.map((doc, index) => {
        const data = doc.data();
        return {
          userId: doc.id,
          displayName: data.displayName,
          totalTaps: data.totalTaps || 0,
          totalSpent: data.totalSpentCents || 0,
          weeklyTaps: data.weeklyTaps || 0,
          lastUpdated: data.lastUpdated?.toDate() || new Date(),
          rank: index + 1,
        };
      });
      callback(entries);
    });
  } else {
    // Weekly leaderboard
    const q = query(
      collection(db, 'users'),
      orderBy('weeklyTaps', 'desc'),
      limit(limitCount)
    );

    unsubscribe = onSnapshot(q, (snapshot) => {
      const entries: LeaderboardEntry[] = snapshot.docs.map((doc, index) => {
        const data = doc.data();
        return {
          userId: doc.id,
          displayName: data.displayName,
          totalTaps: data.totalTaps || 0,
          totalSpent: data.totalSpentCents || 0,
          weeklyTaps: data.weeklyTaps || 0,
          lastUpdated: data.lastUpdated?.toDate() || new Date(),
          rank: index + 1,
        };
      });
      callback(entries);
    });
  }

  return unsubscribe;
}

/**
 * Get leaderboard entries directly from Firestore (without Cloud Function)
 * Fallback method for real-time updates
 */
export async function getLeaderboardDirect(
  type: LeaderboardType,
  limitCount: number = 100
): Promise<LeaderboardEntry[]> {
  try {
    let q;

    if (type === 'allTimeTaps') {
      q = query(
        collection(db, 'users'),
        orderBy('totalTaps', 'desc'),
        limit(limitCount)
      );
    } else if (type === 'allTimeSpent') {
      q = query(
        collection(db, 'users'),
        orderBy('totalSpentCents', 'desc'),
        limit(limitCount)
      );
    } else {
      // Weekly
      q = query(
        collection(db, 'users'),
        orderBy('weeklyTaps', 'desc'),
        limit(limitCount)
      );
    }

    const snapshot = await getDocs(q);

    return snapshot.docs.map((doc, index) => {
      const data = doc.data();
      return {
        userId: doc.id,
        displayName: data.displayName,
        totalTaps: data.totalTaps || 0,
        totalSpent: data.totalSpentCents || 0,
        weeklyTaps: data.weeklyTaps || 0,
        lastUpdated: data.lastUpdated?.toDate() || new Date(),
        rank: index + 1,
      };
    });
  } catch (error) {
    console.error('Error fetching leaderboard direct:', error);
    throw error;
  }
}
