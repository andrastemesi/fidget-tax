import { View, Text, StyleSheet, ScrollView, Pressable, Alert, ActivityIndicator } from 'react-native';
import { useState, useEffect } from 'react';
import { globalStyles } from '../../src/constants/styles';
import { Colors, Spacing, Typography, BorderRadius } from '../../src/constants/theme';
import GradientText from '../../src/components/GradientText';
import { useAuth } from '../../src/contexts/AuthContext';
import { iapService, TAP_BUNDLES } from '../../src/services/iapService';

export default function ShopScreen() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [purchasingId, setPurchasingId] = useState<string | null>(null);
  const [iapAvailable, setIapAvailable] = useState(false);

  useEffect(() => {
    // Initialize IAP
    iapService.initialize().then(() => {
      setIapAvailable(iapService.isAvailable());
    });
  }, []);

  const handlePurchase = async (productId: string) => {
    if (!user) {
      Alert.alert('Error', 'You must be logged in to make a purchase');
      return;
    }

    if (!iapAvailable) {
      Alert.alert(
        'Purchases Unavailable',
        'In-app purchases are not available. This could be because:\n\n' +
        '1. You\'re in development mode\n' +
        '2. Products haven\'t been configured in the app stores yet\n' +
        '3. Your device doesn\'t support IAP\n\n' +
        'For testing, the app works without purchases!'
      );
      return;
    }

    setPurchasingId(productId);
    setLoading(true);

    try {
      const success = await iapService.purchaseProduct(productId, user.userId);

      if (success) {
        Alert.alert(
          '💸 Purchase Complete!',
          'Your taps have been added. Now go waste them!',
          [{ text: 'Let\'s Go!', style: 'default' }]
        );
        // Refresh user data
        await user;
      } else {
        Alert.alert('Purchase Failed', 'Something went wrong. Try again or contact support.');
      }
    } catch (error: any) {
      console.error('Purchase error:', error);
      Alert.alert('Error', error.message || 'Failed to complete purchase');
    } finally {
      setLoading(false);
      setPurchasingId(null);
    }
  };

  const handleRestorePurchases = async () => {
    if (!user) {
      Alert.alert('Error', 'You must be logged in to restore purchases');
      return;
    }

    setLoading(true);

    try {
      const restoredCount = await iapService.restorePurchases(user.userId);

      if (restoredCount > 0) {
        Alert.alert(
          '✅ Purchases Restored',
          `Restored ${restoredCount} previous purchase(s)!`
        );
      } else {
        Alert.alert('No Purchases Found', 'No previous purchases to restore.');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to restore purchases');
    } finally {
      setLoading(false);
    }
  };
  return (
    <View style={globalStyles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <GradientText style={styles.title}>TAP SHOP</GradientText>
          <Text style={styles.subtitle}>regret incoming</Text>
          {!iapAvailable && (
            <Text style={styles.devModeNote}>
              🛠️ Dev Mode: IAP not configured
            </Text>
          )}
        </View>

        {TAP_BUNDLES.map((bundle) => {
          const isPurchasing = purchasingId === bundle.productId;

          return (
            <View key={bundle.productId} style={styles.bundleCard}>
              {bundle.badge && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{bundle.badge}</Text>
                </View>
              )}

              <Text style={styles.emoji}>{bundle.title.split(' ')[0]}</Text>
              <Text style={styles.bundleTitle}>{bundle.title.substring(2)}</Text>
              <Text style={styles.bundleSubtitle}>{bundle.description}</Text>

              <View style={styles.divider} />

              <GradientText style={styles.tapsAmount}>
                {bundle.taps.toLocaleString()}
              </GradientText>
              <Text style={styles.tapsLabel}>taps of pure dopamine</Text>

              <Text style={styles.price}>{bundle.price}</Text>

              <Pressable
                style={[styles.buyButton, isPurchasing && styles.buyButtonDisabled]}
                onPress={() => handlePurchase(bundle.productId)}
                disabled={loading || isPurchasing}
              >
                {isPurchasing ? (
                  <ActivityIndicator color={Colors.foreground} />
                ) : (
                  <Text style={styles.buyButtonText}>
                    {bundle.taps === 10000 ? 'Please Don\'t' : 'Buy This Regret'}
                  </Text>
                )}
              </Pressable>
            </View>
          );
        })}

        <Pressable
          style={styles.restoreButton}
          onPress={handleRestorePurchases}
          disabled={loading}
        >
          <Text style={styles.restoreButtonText}>
            Restore Previous Purchases
          </Text>
        </Pressable>

        <Text style={styles.disclaimer}>
          ⚠️ All sales are final. No refunds. Yes, this is a scam. No, you can't stop.
        </Text>
        <Text style={styles.disclaimerSmall}>
          (seriously though what are you doing with your money)
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: Spacing.lg,
    paddingTop: Spacing.xxl,
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  title: {
    fontSize: Typography.huge,
    fontWeight: Typography.extrabold,
    marginBottom: Spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 3,
  },
  subtitle: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
    fontStyle: 'italic',
  },
  bundleCard: {
    backgroundColor: Colors.cardBackground,
    borderRadius: 20,
    padding: Spacing.xl,
    marginBottom: Spacing.lg,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.primary,
    position: 'relative',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  badge: {
    position: 'absolute',
    top: -12,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    borderWidth: 2,
    borderColor: Colors.background,
  },
  badgeText: {
    fontSize: Typography.xs,
    fontWeight: Typography.extrabold,
    color: Colors.foreground,
    textTransform: 'uppercase',
  },
  emoji: {
    fontSize: 48,
    marginBottom: Spacing.md,
  },
  bundleTitle: {
    fontSize: Typography.xl,
    fontWeight: Typography.extrabold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
    textTransform: 'uppercase',
  },
  bundleSubtitle: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
    fontStyle: 'italic',
    marginBottom: Spacing.md,
  },
  divider: {
    width: '100%',
    height: 1,
    backgroundColor: Colors.borderDim,
    marginVertical: Spacing.md,
  },
  tapsAmount: {
    fontSize: 64,
    fontWeight: Typography.extrabold,
    marginBottom: Spacing.xs,
  },
  tapsLabel: {
    fontSize: Typography.xs,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
    fontStyle: 'italic',
  },
  price: {
    fontSize: Typography.xxxl,
    fontWeight: Typography.extrabold,
    color: Colors.textNeon,
    marginBottom: Spacing.lg,
  },
  buyButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    width: '100%',
    borderWidth: 2,
    borderColor: Colors.primaryLight,
  },
  buyButtonText: {
    fontSize: Typography.base,
    fontWeight: Typography.extrabold,
    color: Colors.foreground,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  disclaimer: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: Spacing.xl,
    fontStyle: 'italic',
    lineHeight: 20,
  },
  disclaimerSmall: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: Spacing.sm,
    fontStyle: 'italic',
  },
  devModeNote: {
    fontSize: Typography.xs,
    color: Colors.textNeon,
    marginTop: Spacing.sm,
    fontStyle: 'italic',
  },
  buyButtonDisabled: {
    opacity: 0.6,
  },
  restoreButton: {
    backgroundColor: Colors.cardBackground,
    borderWidth: 2,
    borderColor: Colors.textNeon,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.lg,
    marginBottom: Spacing.xl,
  },
  restoreButtonText: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.textNeon,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
});
