import { View, Text, StyleSheet } from 'react-native';
import { Colors, Spacing, Typography } from '../constants/theme';
import { moderateScale } from '../utils/responsive';

interface TapCounterProps {
  totalTaps: number;
  totalSpent: number; // in dollars
  balance: number;
  freeTapsRemaining?: number;
}

export default function TapCounter({
  totalTaps,
  totalSpent,
  balance,
  freeTapsRemaining,
}: TapCounterProps) {
  return (
    <View style={styles.container}>
      {/* Stats */}
      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>💸 Total Spent</Text>
          <Text style={styles.statValue}>${totalSpent.toFixed(2)}</Text>
        </View>

        <View style={styles.statItem}>
          <Text style={styles.statLabel}>👆 Total Taps</Text>
          <Text style={styles.statValue}>{totalTaps.toLocaleString()}</Text>
        </View>
      </View>

      {/* Balance Card */}
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Balance</Text>
        <Text style={styles.balanceValue}>{balance} taps</Text>
        {freeTapsRemaining !== undefined && freeTapsRemaining > 0 && (
          <Text style={styles.balanceSubtext}>
            {freeTapsRemaining} free taps remaining
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.lg,
  },
  statItem: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  statValue: {
    fontSize: Typography.xxl,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  balanceCard: {
    backgroundColor: Colors.cardBackground,
    borderRadius: moderateScale(16),
    padding: Spacing.lg,
    alignItems: 'center',
    borderWidth: moderateScale(1),
    borderColor: Colors.primary,
  },
  balanceLabel: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  balanceValue: {
    fontSize: Typography.huge,
    fontWeight: Typography.extrabold,
    color: Colors.primary,
    marginBottom: Spacing.xs,
  },
  balanceSubtext: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
  },
});
