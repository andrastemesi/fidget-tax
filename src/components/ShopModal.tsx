import React, { useState } from 'react';
import { Modal, View, Text, StyleSheet, ScrollView, Pressable, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Spacing, Typography, BorderRadius } from '../constants/theme';
import { moderateScale } from '../utils/responsive';
import GradientText from './GradientText';
import { useAuth } from '../contexts/AuthContext';
import { useIAPContext } from '../contexts/IAPContext';
import { TAP_BUNDLES } from '../services/iapService';
import { tapSyncService } from '../services/tapSyncService';

interface ShopModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function ShopModal({ visible, onClose }: ShopModalProps) {
  const insets = useSafeAreaInsets();
  const { user, refreshUser } = useAuth();
  const { connected, products, isInitializing, purchaseProduct } = useIAPContext();
  const [loading, setLoading] = useState(false);
  const [purchasingId, setPurchasingId] = useState<string | null>(null);
  const [selectedBundle, setSelectedBundle] = useState<string>(TAP_BUNDLES[2].productId); // Default to middle option
  const [showingInfo, setShowingInfo] = useState<string | null>(null);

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
      await tapSyncService.forceSyncTaps(user.userId);

      // Use context's purchaseProduct method
      const purchaseResult = await purchaseProduct(productId);

      if (purchaseResult.success) {
        // Close modal - global alerts (PendingPurchaseAlert/PurchaseCompleteAlert) will show via events
        // User data will be refreshed by the purchase callback
        onClose();
      } else {
        Alert.alert('Purchase Failed', 'Something went wrong. Try again or contact support.');
      }
    } catch (error: any) {
      console.error('Purchase error:', error);

      // User cancelled - don't show error
      if (error?.code === 'user-cancelled') {
        return;
      }

      // Show user-friendly error message
      const errorMessage = error?.message || 'Failed to complete purchase';
      Alert.alert('Error', errorMessage);
    } finally {
      setLoading(false);
      setPurchasingId(null);
    }
  };

  const selectedBundleData = products.find(b => b.productId === selectedBundle) || products[2];

  const handleInfoPress = (bundleId: string) => {
    setShowingInfo(showingInfo === bundleId ? null : bundleId);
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
        {/* Main content */}
        <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + Spacing.md }]}>
          <View style={styles.heroSection}>
            {/* Close button - aligned with title */}
            <Pressable style={styles.closeButton} onPress={onClose}>
              <Text style={styles.closeButtonText}>✕</Text>
            </Pressable>

            <GradientText style={styles.title}>INSUFFICIENT BALANCE</GradientText>
            <Text style={[styles.subtitle, (isInitializing || !connected) && { marginBottom: Spacing.lg }]}>
              Premium tactile experience awaits.
            </Text>

            {isInitializing ? (
              <View style={styles.initializingContainer}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.initializingText}>Connecting to store...</Text>
              </View>
            ) : !connected && (
              <Text style={styles.devModeNote}>
                ⚠️ Unable to connect to store. Please check your connection and try again.
              </Text>
            )}
          </View>

          {/* Product Grid (2x2) */}
          <View style={styles.productGrid}>
            {products.slice(0, 4).map((bundle, index) => {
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
          {products[4] && (
            <Pressable
              style={[
                styles.productCardWide,
                selectedBundle === products[4].productId && styles.productCardSelected,
              ]}
              onPress={() => {
                setSelectedBundle(products[4].productId);
                setShowingInfo(null);
              }}
            >
              {products[4].badge && (
                <View style={styles.cardBadge}>
                  <Text style={styles.cardBadgeText}>{products[4].badge}</Text>
                </View>
              )}
              <Pressable
                onPress={() => handleInfoPress(products[4].productId)}
                style={styles.infoIconTopRight}
                hitSlop={8}
              >
                <Text style={styles.infoIconText}>ⓘ</Text>
              </Pressable>
              {showingInfo === products[4].productId && (
                <View style={styles.infoOverlay}>
                  <Text style={styles.infoOverlayText}>{products[4].description}</Text>
                </View>
              )}
              <Text style={styles.cardEmoji}>{products[4].title.split(' ')[0]}</Text>
              <Text style={[styles.cardTitle, selectedBundle === products[4].productId && styles.cardTitleSelected]}>
                {products[4].title.substring(2)}
              </Text>
              <View style={styles.cardBottom}>
                <Text style={styles.cardTaps}>{products[4].taps.toLocaleString()} taps</Text>
                <Text style={styles.cardPrice}>{products[4].price}</Text>
              </View>
            </Pressable>
          )}

          {/* Purchase Button */}
          <Pressable
            style={[styles.purchaseButton, (loading || isInitializing || !connected) && styles.purchaseButtonDisabled]}
            onPress={handlePurchase}
            disabled={loading || isInitializing || !connected}
          >
            {loading ? (
              <ActivityIndicator color={Colors.foreground} />
            ) : (
              <Text style={styles.purchaseButtonText}>
                {isInitializing
                  ? 'CONNECTING...'
                  : !connected
                  ? 'STORE UNAVAILABLE'
                  : `BUY ${selectedBundleData.title.substring(2).toUpperCase()} FOR ${selectedBundleData.price}`
                }
              </Text>
            )}
          </Pressable>

          <Text style={styles.disclaimer}>
            Sales final. Engagement guaranteed.{'\n'}Not financial advice.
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
    fontSize: moderateScale(9, 0.85),
    fontWeight: Typography.extrabold,
    color: Colors.foreground,
    textTransform: 'uppercase',
  },
  cardEmoji: {
    fontSize: moderateScale(52, 0.85),
    marginBottom: Spacing.xs,
    marginTop: Spacing.xs,
  },
  cardTitle: {
    fontSize: moderateScale(18, 0.85),
    fontWeight: Typography.extrabold,
    color: Colors.primary,
    textAlign: 'center',
    lineHeight: moderateScale(22, 0.85),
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
    fontSize: moderateScale(18, 0.85),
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
    fontSize: moderateScale(13, 0.85),
    color: Colors.textMuted,
    fontStyle: 'italic',
    textAlign: 'center',
    lineHeight: moderateScale(16, 0.85),
  },
  cardBottom: {
    alignItems: 'center',
    marginTop: 'auto',
  },
  cardTaps: {
    fontSize: moderateScale(19, 0.85),
    fontWeight: Typography.extrabold,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 2,
  },
  cardPrice: {
    fontSize: moderateScale(14, 0.85),
    fontWeight: Typography.bold,
    color: Colors.primary,
    textAlign: 'center',
  },
  purchaseButton: {
    backgroundColor: Colors.primary,
    marginHorizontal: 0,
    marginTop: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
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
