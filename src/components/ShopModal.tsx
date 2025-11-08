import React, { useState } from 'react';
import { Modal, View, Text, StyleSheet, ScrollView, Pressable, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Spacing, Typography, BorderRadius } from '../constants/theme';
import GradientText from './GradientText';
import PurchaseCompleteAlert from './PurchaseCompleteAlert';
import PendingPurchaseAlert from './PendingPurchaseAlert';
import { useAuth } from '../contexts/AuthContext';
import { iapService, TAP_BUNDLES } from '../services/iapService';
import { tapSyncService } from '../services/tapSyncService';

interface ShopModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function ShopModal({ visible, onClose }: ShopModalProps) {
  const insets = useSafeAreaInsets();
  const { user, refreshUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [purchasingId, setPurchasingId] = useState<string | null>(null);
  const [selectedBundle, setSelectedBundle] = useState<string>(TAP_BUNDLES[2].productId); // Default to middle option
  const [iapAvailable, setIapAvailable] = useState(false);
  const [iapInitializing, setIapInitializing] = useState(true);
  const [showingInfo, setShowingInfo] = useState<string | null>(null);
  const [localizedBundles, setLocalizedBundles] = useState(TAP_BUNDLES);
  const [showPurchaseComplete, setShowPurchaseComplete] = useState(false);
  const [showPurchasePending, setShowPurchasePending] = useState(false);
  const [iapError, setIapError] = useState<string | null>(null);

  React.useEffect(() => {
    if (visible) {
      // Initialize IAP when modal opens
      setIapInitializing(true);
      setIapError(null);
      iapService.initialize()
        .then(async () => {
          setIapAvailable(iapService.isAvailable());
          // Give loadProducts() time to complete if it hasn't already
          // (belt-and-suspenders approach - initialize should already await loadProducts)
          await new Promise(resolve => setTimeout(resolve, 100));
          // Load products with localized prices
          const products = iapService.getProducts();
          setLocalizedBundles(products);
          setIapInitializing(false);
        })
        .catch((error) => {
          console.error('Failed to initialize IAP:', error);
          setIapError('Unable to connect to the store. Please try again later.');
          setIapInitializing(false);
          setIapAvailable(false);
        });
    } else {
      // Reset initialization state when modal closes
      setIapInitializing(true);
      setIapError(null);
    }
  }, [visible]);

  const handlePurchase = async () => {
    const productId = selectedBundle;

    if (!user) {
      Alert.alert('Error', 'You must be logged in to make a purchase');
      return;
    }

    setPurchasingId(productId);
    setLoading(true);

    try {
      // Force sync any pending taps before purchase to ensure server balance is up-to-date
      console.log('🔄 Force syncing pending taps before purchase...');
      await tapSyncService.forceSyncTaps(user.userId);
      console.log('✅ Pre-purchase sync complete');

      let success = false;

      if (!iapAvailable) {
        // Dev mode: simulate purchase by calling Cloud Function with fake receipt
        console.log('🛠️ Dev mode: simulating purchase for', productId);
        const bundle = TAP_BUNDLES.find(b => b.productId === productId);

        if (bundle) {
          // Call validatePurchase Cloud Function with dev mode receipt
          const { httpsCallable } = await import('firebase/functions');
          const { functions } = await import('../config/firebase');
          const validatePurchase = httpsCallable(functions, 'validatePurchase');

          const result = await validatePurchase({
            productId: productId,
            receipt: `dev-mode-${Date.now()}`, // Fake receipt for dev
            platform: 'dev',
          });

          success = (result.data as any).success;
          console.log('✅ Dev purchase result:', result.data);
        }
      } else {
        // Production mode: use real IAP
        const purchaseResult = await iapService.purchaseProduct(productId, user.userId);
        success = purchaseResult.success;

        if (purchaseResult.success && purchaseResult.pending) {
          // Pending purchase - show pending modal
          setShowPurchasePending(true);
          return; // Don't show purchase complete
        }
      }

      if (success) {
        // Refresh user data - this will always update even if there are pending taps
        // because purchases must be reflected immediately
        await refreshUser();
        // Show success alert
        setShowPurchaseComplete(true);
      } else {
        Alert.alert('Purchase Failed', 'Something went wrong. Try again or contact support.');
      }
    } catch (error: any) {
      console.error('Purchase error:', error);

      // Show detailed error for debugging
      const errorMessage = error?.message || 'Failed to complete purchase';
      const errorCode = error?.code || 'unknown';
      const errorDetails = JSON.stringify(error, Object.getOwnPropertyNames(error), 2);

      console.error('Full error details:', errorDetails);

      // Show user-friendly + debug info
      Alert.alert(
        'Error',
        `${errorMessage}\n\nCode: ${errorCode}\n\nDebug: ${errorDetails.substring(0, 200)}`
      );
    } finally {
      setLoading(false);
      setPurchasingId(null);
    }
  };

  const selectedBundleData = localizedBundles.find(b => b.productId === selectedBundle) || localizedBundles[2];

  const handleInfoPress = (bundleId: string) => {
    setShowingInfo(showingInfo === bundleId ? null : bundleId);
  };

  const handlePurchaseCompleteDismiss = () => {
    setShowPurchaseComplete(false);
    onClose();
  };

  const handlePurchasePendingDismiss = () => {
    setShowPurchasePending(false);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <SafeAreaView style={styles.container} edges={['bottom']}>
        {/* Purchase Complete Alert */}
        <PurchaseCompleteAlert
          visible={showPurchaseComplete}
          onDismiss={handlePurchaseCompleteDismiss}
        />

        {/* Purchase Pending Alert */}
        <PendingPurchaseAlert
          visible={showPurchasePending}
          onDismiss={handlePurchasePendingDismiss}
        />

        {/* Main content */}
        <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + Spacing.md }]}>
          <View style={styles.heroSection}>
            {/* Close button - aligned with title */}
            <Pressable style={styles.closeButton} onPress={onClose}>
              <Text style={styles.closeButtonText}>✕</Text>
            </Pressable>

            <GradientText style={styles.title}>INSUFFICIENT BALANCE</GradientText>
            <Text style={[styles.subtitle, (iapInitializing || !iapAvailable) && { marginBottom: Spacing.lg }]}>
              Premium tactile experience awaits.
            </Text>

            {iapInitializing ? (
              <View style={styles.initializingContainer}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.initializingText}>Connecting to store...</Text>
              </View>
            ) : iapError ? (
              <Text style={styles.errorText}>
                ⚠️ {iapError}
              </Text>
            ) : !iapAvailable && (
              <Text style={styles.devModeNote}>
                🛠️ Dev Mode: IAP not configured
              </Text>
            )}
          </View>

          {/* Product Grid (2x2) */}
          <View style={styles.productGrid}>
            {localizedBundles.slice(0, 4).map((bundle, index) => {
              const isSelected = bundle.productId === selectedBundle;

              return (
                <Pressable
                  key={bundle.productId}
                  style={[
                    styles.productCard,
                    isSelected && styles.productCardSelected,
                    bundle.badge === '⭐ MOST POPULAR' && styles.mostPopularCard,
                  ]}
                  onPress={() => {
                    setSelectedBundle(bundle.productId);
                    setShowingInfo(null);
                  }}
                >
                  {bundle.badge && (
                    <View style={styles.cardBadge}>
                      <Text style={styles.cardBadgeText}>{bundle.badge}</Text>
                    </View>
                  )}
                  <Pressable
                    onPress={() => handleInfoPress(bundle.productId)}
                    style={styles.infoIconTopRight}
                    hitSlop={8}
                  >
                    <Text style={styles.infoIconText}>ⓘ</Text>
                  </Pressable>
                  {showingInfo === bundle.productId && (
                    <View style={styles.infoOverlay}>
                      <Text style={styles.infoOverlayText}>{bundle.description}</Text>
                    </View>
                  )}
                  <Text style={styles.cardEmoji}>{bundle.title.split(' ')[0]}</Text>
                  <Text style={[styles.cardTitle, isSelected && styles.cardTitleSelected]}>
                    {bundle.title.substring(2)}
                  </Text>
                  <View style={styles.cardBottom}>
                    <Text style={styles.cardTaps}>{bundle.taps.toLocaleString()} taps</Text>
                    <Text style={styles.cardPrice}>{bundle.price}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* 5th Card Centered */}
          {localizedBundles[4] && (
            <Pressable
              style={[
                styles.productCardWide,
                selectedBundle === localizedBundles[4].productId && styles.productCardSelected,
              ]}
              onPress={() => {
                setSelectedBundle(localizedBundles[4].productId);
                setShowingInfo(null);
              }}
            >
              {localizedBundles[4].badge && (
                <View style={styles.cardBadge}>
                  <Text style={styles.cardBadgeText}>{localizedBundles[4].badge}</Text>
                </View>
              )}
              <Pressable
                onPress={() => handleInfoPress(localizedBundles[4].productId)}
                style={styles.infoIconTopRight}
                hitSlop={8}
              >
                <Text style={styles.infoIconText}>ⓘ</Text>
              </Pressable>
              {showingInfo === localizedBundles[4].productId && (
                <View style={styles.infoOverlay}>
                  <Text style={styles.infoOverlayText}>{localizedBundles[4].description}</Text>
                </View>
              )}
              <Text style={styles.cardEmoji}>{localizedBundles[4].title.split(' ')[0]}</Text>
              <Text style={[styles.cardTitle, selectedBundle === localizedBundles[4].productId && styles.cardTitleSelected]}>
                {localizedBundles[4].title.substring(2)}
              </Text>
              <View style={styles.cardBottom}>
                <Text style={styles.cardTaps}>{localizedBundles[4].taps.toLocaleString()} taps</Text>
                <Text style={styles.cardPrice}>{localizedBundles[4].price}</Text>
              </View>
            </Pressable>
          )}

          {/* Purchase Button */}
          <Pressable
            style={[styles.purchaseButton, (loading || iapInitializing) && styles.purchaseButtonDisabled]}
            onPress={handlePurchase}
            disabled={loading || iapInitializing}
          >
            {loading ? (
              <ActivityIndicator color={Colors.foreground} />
            ) : (
              <Text style={styles.purchaseButtonText}>
                {iapInitializing
                  ? 'CONNECTING...'
                  : `BUY ${selectedBundleData.title.substring(2).toUpperCase()} FOR ${selectedBundleData.price}`
                }
              </Text>
            )}
          </Pressable>

          <Text style={styles.disclaimer}>
            Sales final. Engagement guaranteed. Not financial advice.
          </Text>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  closeButton: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.cardBackground,
    borderWidth: 2,
    borderColor: Colors.borderDim,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  closeButtonText: {
    fontSize: Typography.lg,
    color: Colors.textSecondary,
    fontWeight: Typography.bold,
  },
  scrollContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.lg,
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: Typography.xxxl,
    fontWeight: Typography.extrabold,
    marginBottom: Spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 1,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
    fontStyle: 'italic',
  },
  devModeNote: {
    fontSize: Typography.xs,
    color: Colors.textNeon,
    marginTop: Spacing.sm,
    fontStyle: 'italic',
  },
  errorText: {
    fontSize: Typography.xs,
    color: '#ff6b6b',
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
  initializingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  initializingText: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    fontStyle: 'italic',
  },
  productGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  productCard: {
    width: '48.5%',
    backgroundColor: Colors.cardBackground,
    borderRadius: 20,
    padding: 16,
    marginBottom: Spacing.md,
    borderWidth: 2,
    borderColor: Colors.primary,
    alignItems: 'center',
    minHeight: 160,
    justifyContent: 'space-between',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  productCardWide: {
    width: '100%',
    backgroundColor: Colors.cardBackground,
    borderRadius: 20,
    padding: 16,
    marginBottom: Spacing.lg,
    borderWidth: 2,
    borderColor: Colors.primary,
    alignItems: 'center',
    minHeight: 160,
    justifyContent: 'space-between',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  productCardSelected: {
    borderColor: Colors.secondary,
    borderWidth: 3,
    backgroundColor: Colors.cardBackground,
    shadowColor: Colors.secondary,
    shadowOpacity: 0.7,
    shadowRadius: 12,
    elevation: 10,
  },
  mostPopularCard: {
    shadowColor: Colors.primary,
    shadowOpacity: 0.6,
    shadowRadius: 12,
    elevation: 10,
  },
  cardBadge: {
    position: 'absolute',
    top: -10,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  cardBadgeText: {
    fontSize: 9,
    fontWeight: Typography.extrabold,
    color: Colors.foreground,
    textTransform: 'uppercase',
  },
  cardEmoji: {
    fontSize: 52,
    marginBottom: Spacing.xs,
    marginTop: Spacing.xs,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: Typography.extrabold,
    color: Colors.primary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.xs,
  },
  cardTitleSelected: {
    color: Colors.primary,
  },
  infoIconTopRight: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 4,
    paddingVertical: 4,
    zIndex: 10,
  },
  infoIconText: {
    fontSize: 18,
    color: Colors.textNeon,
    opacity: 0.8,
  },
  infoOverlay: {
    position: 'absolute',
    top: 35,
    left: 8,
    right: 8,
    backgroundColor: Colors.cardBackgroundHighlight,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    zIndex: 20,
    borderWidth: 1,
    borderColor: Colors.borderDim,
  },
  infoOverlayText: {
    fontSize: 13,
    color: Colors.textMuted,
    fontStyle: 'italic',
    textAlign: 'center',
    lineHeight: 16,
  },
  cardBottom: {
    alignItems: 'center',
    marginTop: 'auto',
  },
  cardTaps: {
    fontSize: 19,
    fontWeight: Typography.extrabold,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 2,
  },
  cardPrice: {
    fontSize: 14,
    fontWeight: Typography.bold,
    color: Colors.primary,
    textAlign: 'center',
  },
  purchaseButton: {
    backgroundColor: Colors.primary,
    marginHorizontal: 0,
    marginTop: Spacing.md,
    paddingVertical: Spacing.lg,
    borderRadius: BorderRadius.full,
    borderWidth: 2,
    borderColor: Colors.primaryLight,
  },
  purchaseButtonText: {
    fontSize: Typography.base,
    fontWeight: Typography.extrabold,
    color: Colors.foreground,
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  purchaseButtonDisabled: {
    opacity: 0.6,
  },
  disclaimer: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: Spacing.lg,
    fontStyle: 'italic',
  },
});
