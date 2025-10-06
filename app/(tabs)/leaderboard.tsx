import { View, Text, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { useState, useEffect } from 'react';
import { globalStyles } from '../../src/constants/styles';
import { Colors, Spacing, Typography } from '../../src/constants/theme';
import GradientText from '../../src/components/GradientText';
import { useAuth } from '../../src/contexts/AuthContext';
import { subscribeToLeaderboard, getUserRank } from '../../src/services/leaderboardService';
import { LeaderboardEntry } from '../../src/types';

export default function LeaderboardScreen() {
  const { user } = useAuth();
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [userRank, setUserRank] = useState<{ rank: number | null; value: number }>({ rank: null, value: 0 });
  const [totalUsers, setTotalUsers] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Subscribe to real-time leaderboard updates
    const unsubscribe = subscribeToLeaderboard('allTimeTaps', 10, (entries) => {
      setLeaderboard(entries);
      setTotalUsers(entries.length); // Using leaderboard length as a proxy for total users
      setLoading(false);
    });

    // Get user rank
    if (user) {
      getUserRank('allTimeTaps').then((rankData) => {
        setUserRank(rankData);
        // If rank is available, we can use it to estimate total users
        if (rankData.rank && rankData.rank > totalUsers) {
          setTotalUsers(rankData.rank);
        }
      });
    }

    return () => unsubscribe();
  }, [user]);

  const getRankBadge = (rank: number, totalSpent: number) => {
    if (rank === 1) return { text: 'TOP REGARD', icon: '😈', color: '#FF6B00' };
    if (rank === 2) return { text: 'FINANCIAL MENACE', icon: '💸', color: '#00FF88' };
    if (rank === 3) return { text: 'ASPIRING FIRE', icon: '💀', color: '#FFD700' };
    return null;
  };

  const renderItem = ({ item }: any) => {
    const badge = getRankBadge(item.rank, item.totalSpent || 0);

    const getBorderStyle = (rank: number) => {
      if (rank === 1) return { borderColor: '#FF6B00', borderWidth: 3 };
      if (rank === 2) return { borderColor: '#00FF88', borderWidth: 3 };
      if (rank === 3) return { borderColor: '#FFD700', borderWidth: 3 };
      return {};
    };

    return (
      <View style={[
        styles.leaderboardItem,
        getBorderStyle(item.rank)
      ]}>
        <View style={styles.leftSection}>
          <Text style={styles.rankNumber}>{item.rank}</Text>
          <View style={styles.userInfo}>
            <Text style={styles.displayName} numberOfLines={1}>{item.displayName}</Text>
            <Text style={styles.wastedAmount} numberOfLines={1}>
              ${((item.totalSpent || 0) / 100).toFixed(2)} wasted
            </Text>
            <Text style={styles.tapsCount}>
              • {(item.totalTaps || 0).toLocaleString()} taps
            </Text>
          </View>
        </View>

        {badge && (
          <View style={[styles.badge, { backgroundColor: badge.color }]}>
            <View style={styles.badgeContent}>
              <Text style={styles.badgeIcon}>{badge.icon}</Text>
              <Text style={styles.badgeText}>{badge.text}</Text>
            </View>
          </View>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={[globalStyles.container, globalStyles.centered]}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={[globalStyles.body, { marginTop: Spacing.md, color: Colors.textNeon }]}>
          Loading shame list...
        </Text>
      </View>
    );
  }

  const renderHeader = () => (
    <View style={styles.header}>
      <GradientText style={styles.title}>RAT RACE</GradientText>
      <Text style={styles.subtitle}>
        who's winning at losing? (it's them)
      </Text>
    </View>
  );

  return (
    <View style={globalStyles.container}>
      {leaderboard.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No one's wasted money yet 💀</Text>
          <Text style={styles.emptySubtext}>Be the first loser on the leaderboard!</Text>
        </View>
      ) : (
        <FlatList
          data={leaderboard}
          renderItem={renderItem}
          keyExtractor={(item) => item.userId}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.listContainer}
        />
      )}

      {/* Current user rank */}
      <View style={styles.currentUserRank}>
        {userRank.rank !== null ? (
          <>
            <Text style={styles.rankNumberLarge}>#{userRank.rank.toLocaleString()}</Text>
            <Text style={styles.rankPercentage}>
              You're better than {(() => {
                if (totalUsers === 0) return '0%';
                const percentage = Math.round(((totalUsers - userRank.rank) / totalUsers) * 100);
                return `${percentage}%`;
              })()} of brokies 💀
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.rankNumberLarge}>Unranked</Text>
            <Text style={styles.rankPercentage}>
              You're better than {(() => {
                if (leaderboard.length === 0 || !user) return '0%';
                const userTaps = user.totalTaps || 0;
                const usersWithFewerTaps = leaderboard.filter(entry => entry.totalTaps < userTaps).length;
                const percentage = Math.round((usersWithFewerTaps / leaderboard.length) * 100);
                return `${percentage}%`;
              })()} of brokies 💀
            </Text>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    padding: Spacing.lg,
    paddingTop: Spacing.xxl,
    alignItems: 'center',
  },
  title: {
    fontSize: Typography.huge,
    fontWeight: Typography.extrabold,
    marginBottom: Spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  subtitle: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
  },
  listContainer: {
    padding: Spacing.lg,
    paddingTop: 0,
  },
  leaderboardItem: {
    backgroundColor: Colors.cardBackground,
    borderRadius: 16,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 2,
    borderColor: Colors.borderDim,
    position: 'relative',
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 130,
  },
  rankNumber: {
    fontSize: Typography.xxxl,
    fontWeight: Typography.extrabold,
    color: Colors.textSecondary,
    width: 40,
    marginRight: 0,
    textAlign: 'left',
  },
  userInfo: {
    flex: 1,
  },
  displayName: {
    fontSize: Typography.md,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  wastedAmount: {
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
    color: Colors.textNeon,
    marginBottom: 2,
  },
  tapsCount: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
  },
  badge: {
    position: 'absolute',
    top: '50%',
    right: Spacing.sm,
    transform: [{ translateY: -16 }],
    borderRadius: 20,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: 130,
  },
  badgeContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeIcon: {
    fontSize: Typography.base,
    marginRight: Spacing.xs,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    textTransform: 'uppercase',
    textAlign: 'center',
    maxWidth: 70,
  },
  currentUserRank: {
    padding: Spacing.md,
    borderTopWidth: 2,
    borderTopColor: Colors.borderDim,
    backgroundColor: Colors.background,
    alignItems: 'center',
  },
  rankNumberLarge: {
    fontSize: 64,
    fontWeight: Typography.extrabold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
    marginTop: 0,
  },
  rankPercentage: {
    fontSize: Typography.base,
    color: Colors.textSecondary,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  emptyText: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  emptySubtext: {
    fontSize: Typography.base,
    color: Colors.textMuted,
    fontStyle: 'italic',
  },
});
