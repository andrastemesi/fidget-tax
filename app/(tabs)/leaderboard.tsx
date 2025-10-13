import { View, Text, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { useState, useEffect } from 'react';
import { globalStyles } from '../../src/constants/styles';
import { Colors, Spacing, Typography } from '../../src/constants/theme';
import GradientText from '../../src/components/GradientText';
import { useAuth } from '../../src/contexts/AuthContext';
import { subscribeToLeaderboard, getUserRank, getTotalUsers } from '../../src/services/leaderboardService';
import { LeaderboardEntry } from '../../src/types';
// TODO: Enable after native rebuild - requires react-native-share
// import ShareToTikTokButton from '../../src/components/ShareToTikTokButton';

export default function LeaderboardScreen() {
  const { user } = useAuth();
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [userRank, setUserRank] = useState<{ rank: number | null; value: number }>({ rank: null, value: 0 });
  const [totalUsers, setTotalUsers] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fetch total users count for accurate percentage calculations
    getTotalUsers().then((count) => {
      setTotalUsers(count);
    }).catch((error) => {
      console.error('Error fetching total users:', error);
    });

    // Subscribe to real-time leaderboard updates
    const unsubscribe = subscribeToLeaderboard('allTimeTaps', 10, (entries) => {
      setLeaderboard(entries);
      setLoading(false);
    });

    // Get user rank
    if (user) {
      getUserRank('allTimeTaps').then((rankData) => {
        setUserRank(rankData);
      });
    }

    return () => unsubscribe();
  }, [user]);

  const getRankBadge = (rank: number, totalSpent: number) => {
    if (rank === 1) return { text: 'CEO OF TAPPING', icon: '👑', color: '#FF6B00' };
    if (rank === 2) return { text: 'SILVER WHALE', icon: '🥈', color: '#00FF88' };
    if (rank === 3) return { text: 'BRONZE EXECUTIVE', icon: '🥉', color: '#FFD700' };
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
              ${((item.totalSpent || 0) / 100).toFixed(2)} deployed
            </Text>
            <Text style={styles.tapsCount}>
              • {(item.totalTaps || 0).toLocaleString()} taps
            </Text>
          </View>
        </View>

        {badge && (
          <View style={[styles.badge, { backgroundColor: badge.color + '90' }]}>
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
          Retrieving top executives...
        </Text>
      </View>
    );
  }

  const renderHeader = () => (
    <View style={styles.header}>
      <GradientText style={styles.title}>RAT RACE</GradientText>
      <Text style={styles.subtitle}>
        Climbing the financial food chain.
      </Text>
    </View>
  );

  return (
    <View style={globalStyles.container}>
      {leaderboard.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>Market entry pending.</Text>
          <Text style={styles.emptySubtext}>No participants yet.</Text>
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
        {/* Show rank number only if in top 100, otherwise show Unranked */}
        {userRank.rank !== null && userRank.rank <= 100 ? (
          <Text style={styles.rankNumberLarge}>#{userRank.rank.toLocaleString()}</Text>
        ) : (
          <Text style={styles.rankNumberLarge}>Unranked</Text>
        )}

        <Text style={styles.rankPercentage}>
          You're ahead of{' '}
          <Text style={styles.percentageHighlight}>
            {(() => {
              if (totalUsers === 0 || !userRank.rank) return '0%';
              // Users with taps <= my taps (including me) / total users
              // If rank = 1 and totalUsers = 10, then (10 - 1 + 1) / 10 = 100%
              const usersWithLessOrEqualTaps = totalUsers - userRank.rank + 1;
              const percentage = Math.round((usersWithLessOrEqualTaps / totalUsers) * 100);
              return `${percentage}%`;
            })()}
          </Text>
          {' '}of consumers 📊
        </Text>

        {/* Share to TikTok button - Disabled until native rebuild */}
        {/* {user && (
          <View style={styles.shareButtonContainer}>
            <ShareToTikTokButton
              userStats={{
                rank: userRank.rank,
                totalTaps: user.totalTaps || 0,
                totalSpent: user.totalSpentCents || 0,
                displayName: user.displayName || 'Anonymous',
              }}
            />
          </View>
        )} */}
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
    paddingRight: Spacing.sm,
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
    paddingRight: Spacing.sm,
  },
  displayName: {
    fontSize: Typography.lg,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
    paddingBottom: Spacing.xs / 2,
    borderBottomWidth: 2,
    borderBottomColor: Colors.borderDim,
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
    bottom: Spacing.lg,
    right: Spacing.sm,
    borderRadius: 20,
    paddingHorizontal: Spacing.xs,
    paddingVertical: Spacing.xs,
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
    marginRight: 0,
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
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.md,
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
  percentageHighlight: {
    color: Colors.primary,
    fontWeight: Typography.bold,
  },
  shareButtonContainer: {
    marginTop: Spacing.lg,
    width: '100%',
    paddingHorizontal: Spacing.lg,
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
