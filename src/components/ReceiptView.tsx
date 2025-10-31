import { View, Text, StyleSheet } from 'react-native';
import { forwardRef } from 'react';
import { Colors, Typography, Spacing } from '../constants/theme';

interface ReceiptViewProps {
  displayName: string;
  totalTaps: number;
  totalSpentCents: number;
  rank: number | null;
  userId: string;
}

// Generate a receipt reference number based on userId and timestamp
function generateReceiptRef(userId: string): string {
  const year = new Date().getFullYear();
  const userSuffix = userId.slice(-6).toUpperCase();
  return `FTX-${year}-${userSuffix}`;
}

// Format date for receipt
function formatReceiptDate(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  const hours = String(now.getUTCHours()).padStart(2, '0');
  const minutes = String(now.getUTCMinutes()).padStart(2, '0');

  return `${year}-${month}-${day} ${hours}:${minutes} UTC`;
}

// Get status based on rank
function getStatusText(rank: number | null, totalSpentCents: number): string {
  if (rank === 1) return 'CEO OF TAPPING';
  if (rank === 2) return 'SILVER WHALE';
  if (rank === 3) return 'BRONZE EXECUTIVE';
  if (rank && rank <= 10) return 'MARKET LEADER';
  if (totalSpentCents >= 10000) return 'CAPITAL DEPLOYER';
  if (totalSpentCents >= 5000) return 'ENGAGED INVESTOR';
  return 'VALUED CONSUMER';
}

// Calculate percentage ahead
function getPercentageAhead(rank: number | null, totalUsers: number): string {
  if (!rank || totalUsers === 0) return '0';
  // Users with taps <= my taps (including me) / total users
  // If rank = 1 and totalUsers = 10, then (10 - 1 + 1) / 10 = 100%
  const usersWithLessOrEqualTaps = totalUsers - rank + 1;
  const percentage = Math.round((usersWithLessOrEqualTaps / totalUsers) * 100);
  return String(percentage);
}

const ReceiptView = forwardRef<View, ReceiptViewProps>(({
  displayName,
  totalTaps,
  totalSpentCents,
  rank,
  userId,
}, ref) => {
  const totalSpentDollars = (totalSpentCents / 100).toFixed(2);
  // VAT is included in the total, so calculate the base amount and VAT separately
  // Total = Base + VAT, where VAT = Base * 0.42
  // Total = Base * 1.42, so Base = Total / 1.42
  const baseAmount = (totalSpentCents / 1.42 / 100).toFixed(2);
  const vatAmount = ((totalSpentCents / 100) - (totalSpentCents / 1.42 / 100)).toFixed(2);
  const receiptRef = generateReceiptRef(userId);
  const receiptDate = formatReceiptDate();
  const status = getStatusText(rank, totalSpentCents);

  // Assume we have 1000 total users for percentage (you can pass this as prop if available)
  const percentageAhead = rank ? getPercentageAhead(rank, 1000) : '0';

  return (
    <View ref={ref} style={styles.container} collapsable={false}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>FIDGET TAX</Text>
        <Text style={styles.subtitle}>OPTIMIZING ENGAGEMENT</Text>
      </View>

      {/* Activity Statement Header */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>ACTIVITY STATEMENT</Text>
        <Text style={styles.metaText}>Date: {receiptDate}</Text>
        <Text style={styles.metaText}>Statement Ref: {receiptRef}</Text>
      </View>

      <View style={styles.divider} />

      {/* Economic Activity */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Economic Activity Contribution</Text>

        <View style={styles.lineItem}>
          <Text style={styles.lineItemLabel}>{totalTaps.toLocaleString()} units deployed</Text>
          <Text style={styles.lineItemValue}>${baseAmount}</Text>
        </View>

        <View style={styles.lineItem}>
          <Text style={styles.lineItemLabel}>@ $0.01/unit</Text>
        </View>
      </View>

      <View style={styles.divider} />

      {/* Totals */}
      <View style={styles.section}>
        <View style={styles.lineItem}>
          <Text style={styles.totalLabel}>Total Contribution:</Text>
          <Text style={styles.totalValue}>${baseAmount}</Text>
        </View>

        <View style={styles.lineItem}>
          <Text style={styles.lineItemLabel}>Vibes Amplification Tax (VAT 42%):</Text>
          <Text style={styles.lineItemValue}>${vatAmount}</Text>
        </View>

        <View style={styles.lineItem}>
          <Text style={styles.lineItemLabel}>Engagement Optimization Surcharge:</Text>
          <Text style={styles.lineItemValue}>$0.00</Text>
        </View>
      </View>

      <View style={styles.divider} />

      {/* Final Total */}
      <View style={styles.section}>
        <View style={styles.lineItem}>
          <Text style={styles.grandTotalLabel}>TOTAL VALUED:</Text>
          <Text style={styles.grandTotalValue}>${totalSpentDollars}</Text>
        </View>
      </View>

      <View style={styles.divider} />

      {/* Status */}
      <View style={styles.section}>
        <Text style={styles.statusTitle}>Current Status: {status}</Text>
        <Text style={styles.statusSubtext}>
          Ahead of {percentageAhead}% of participants in the engagement economy.
        </Text>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Thank you for your continued liquidity deployment.
        </Text>
        <Text style={[styles.footerText, styles.disclaimer]}>
          Fidget Tax Corp. is not responsible for real-world asset depreciation.
        </Text>
        <Text style={[styles.footerText, styles.disclaimer]}>
          This is a commemorative statement. Actual financial receipts are issued by your app store operator.
        </Text>

        <View style={styles.hashtags}>
          <Text style={styles.hashtag}>#FidgetTax</Text>
          <Text style={styles.hashtag}>#MarketEngagement</Text>
        </View>
      </View>
    </View>
  );
});

ReceiptView.displayName = 'ReceiptView';

export default ReceiptView;

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    padding: Spacing.xl,
    width: 600, // Fixed width for consistent image size
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: 48,
    fontWeight: '900',
    color: '#000000',
    letterSpacing: 4,
  },
  subtitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000000',
    letterSpacing: 2,
    marginTop: Spacing.xs,
  },
  section: {
    marginVertical: Spacing.md,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#000000',
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  metaText: {
    fontSize: 16,
    color: '#000000',
    marginBottom: Spacing.xs,
  },
  lineItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
    alignItems: 'flex-start',
  },
  lineItemLabel: {
    fontSize: 16,
    color: '#000000',
    flex: 1,
  },
  lineItemValue: {
    fontSize: 16,
    color: '#000000',
    fontWeight: '600',
    textAlign: 'right',
    minWidth: 100,
  },
  totalLabel: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000000',
  },
  totalValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000000',
    textAlign: 'right',
    minWidth: 100,
  },
  grandTotalLabel: {
    fontSize: 24,
    fontWeight: '900',
    color: '#000000',
  },
  grandTotalValue: {
    fontSize: 24,
    fontWeight: '900',
    color: '#000000',
    textAlign: 'right',
    minWidth: 100,
  },
  divider: {
    height: 2,
    backgroundColor: '#000000',
    marginVertical: Spacing.sm,
    opacity: 0.3,
  },
  statusTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#000000',
    marginBottom: Spacing.xs,
  },
  statusSubtext: {
    fontSize: 16,
    color: '#000000',
  },
  footer: {
    marginTop: Spacing.lg,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 14,
    color: '#000000',
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  disclaimer: {
    fontStyle: 'italic',
    fontSize: 12,
    marginTop: Spacing.xs,
  },
  hashtags: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: Spacing.md,
    gap: Spacing.md,
  },
  hashtag: {
    fontSize: 14,
    color: '#000000',
    fontWeight: '600',
  },
});
