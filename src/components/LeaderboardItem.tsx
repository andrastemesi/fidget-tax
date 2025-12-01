import { View, Text, StyleSheet } from 'react-native';
import { Colors, Spacing, Typography } from '../constants/theme';
import { moderateScale } from '../utils/responsive';

interface LeaderboardItemProps {
  rank: number;
  displayName: string;
  taps: number;
  spent: number; // in dollars
  isCurrentUser?: boolean;
}

export default function LeaderboardItem({
  rank,
  displayName,
  taps,
  spent,
  isCurrentUser = false,
}: LeaderboardItemProps) {
  const getRankEmoji = (rank: number) => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return null;
  };

  return (
    <View style={[styles.container, isCurrentUser && styles.currentUser]}>
      <View style={styles.rankContainer}>
        {getRankEmoji(rank) ? (
          <Text style={styles.rankEmoji}>{getRankEmoji(rank)}</Text>
        ) : (
          <Text style={styles.rankNumber}>{rank}</Text>
        )}
      </View>

      <View style={styles.userInfo}>
        <Text style={styles.displayName}>{displayName}</Text>
        <Text style={styles.tapsCount}>
          {taps.toLocaleString()} taps • ${spent.toFixed(2)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.cardBackground,
    borderRadius: moderateScale(12),
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: moderateScale(1),
    borderColor: Colors.border,
  },
  currentUser: {
    borderColor: Colors.primary,
    borderWidth: moderateScale(2),
  },
  rankContainer: {
    width: moderateScale(40),
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  rankEmoji: {
    fontSize: moderateScale(24, 0.85),
  },
  rankNumber: {
    fontSize: Typography.lg,
    fontWeight: Typography.bold,
    color: Colors.textSecondary,
  },
  userInfo: {
    flex: 1,
  },
  displayName: {
    fontSize: Typography.lg,
    fontWeight: Typography.semibold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs / 2,
  },
  tapsCount: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
  },
});
