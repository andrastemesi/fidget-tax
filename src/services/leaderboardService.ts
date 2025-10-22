import { httpsCallable } from 'firebase/functions';
import { functions } from '../config/firebase';
import { LeaderboardEntry } from '../types';

/**
 * Get leaderboard with current user rank and total users
 * Returns all leaderboard data in one call
 */
export async function getLeaderboard(
  limitCount: number = 100
): Promise<{
  entries: LeaderboardEntry[];
  currentUserRank: number | null;
  currentUserValue: number;
  currentUserSpentCents: number;
  totalUsers: number;
}> {
  try {
    const getLeaderboardFn = httpsCallable(functions, 'getLeaderboard');
    const result = await getLeaderboardFn({ limit: limitCount });
    const data = result.data as {
      entries: any[];
      currentUserRank: number | null;
      currentUserValue: number;
      currentUserSpentCents: number;
      totalUsers: number;
    };

    const entries = data.entries.map((entry, index) => ({
      userId: entry.userId,
      displayName: entry.displayName,
      totalTaps: entry.totalTaps || 0,
      totalSpent: entry.totalSpentCents || entry.totalSpent || 0,
      lastUpdated: entry.lastUpdated ? new Date(entry.lastUpdated) : new Date(),
      rank: index + 1,
    }));

    return {
      entries,
      currentUserRank: data.currentUserRank,
      currentUserValue: data.currentUserValue,
      currentUserSpentCents: data.currentUserSpentCents,
      totalUsers: data.totalUsers,
    };
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    throw error;
  }
}

// Note: getUserRank, getTotalUsers, subscribeToLeaderboard, and getLeaderboardDirect
// are now deprecated. Use getLeaderboard() which returns all data in one call.
