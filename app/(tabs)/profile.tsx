import { View, Text, StyleSheet, ScrollView, Pressable, Alert, Linking, ActivityIndicator } from 'react-native';
import { useState, useRef } from 'react';
import { globalStyles } from '../../src/constants/styles';
import { Colors, Spacing, Typography, BorderRadius } from '../../src/constants/theme';
import { moderateScale } from '../../src/utils/responsive';
import { useAuth } from '../../src/contexts/AuthContext';
import { useSkins } from '../../src/contexts/SkinsContext';
import { useLeaderboardData } from '../../src/contexts/LeaderboardContext';
import { useTaxEvasion } from '../../src/contexts/TaxEvasionContext';
import { useSound } from '../../src/contexts/SoundContext';
import GradientText from '../../src/components/GradientText';
import SkinSelector from '../../src/components/SkinSelector';
import TouchGrassAlert from '../../src/components/TouchGrassAlert';
import ReceiptView from '../../src/components/ReceiptView';
import FederalGrantButton from '../../src/components/FederalGrantButton';
import LiquidityInjectedModal from '../../src/components/LiquidityInjectedModal';
import { shareStats, shareReceiptImage, cleanupReceiptImage } from '../../src/utils/shareStats';
import { generateReceiptImage } from '../../src/utils/receiptImageGenerator';
import { COSMETIC_SKINS } from '../../src/constants/chaos';
import { copyAccountInfo } from '../../src/utils/clipboardUtils';
import { tapSyncService } from '../../src/services/tapSyncService';
import { functionsInstance } from '../../src/config/firebase';

export default function ProfileScreen() {
  const { user, refreshUser } = useAuth();
  const { currentSkin } = useSkins();
  const { leaderboardData } = useLeaderboardData();
  const { isTaxEvading, setTaxEvading } = useTaxEvasion();
  const { isSoundEnabled, setSoundEnabled } = useSound();
  const [showTouchGrassAlert, setShowTouchGrassAlert] = useState(false);
  const [isGeneratingReceipt, setIsGeneratingReceipt] = useState(false);
  const [showLiquidityInjected, setShowLiquidityInjected] = useState(false);
  const [grantedTaps, setGrantedTaps] = useState(0);
  const receiptViewRef = useRef(null);

  // Use rank from shared context (updated when user visits leaderboard)

  const handleTouchGrass = () => {
    setShowTouchGrassAlert(true);
  };

  const handleTaxEvasionToggle = async () => {
    await setTaxEvading(!isTaxEvading);
  };

  const handleSoundToggle = async () => {
    await setSoundEnabled(!isSoundEnabled);
  };

  const handleShareStats = async () => {
    if (!user) return;

    try {
      setIsGeneratingReceipt(true);

      // Wait for the receipt view to render and layout
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Generate receipt image
      const imageUri = await generateReceiptImage(receiptViewRef);

      // Share the receipt
      await shareReceiptImage(imageUri, {
        totalTaps: totalTaps,
        totalSpent: totalSpent,
        displayName: user.displayName,
      });

      // Cleanup after a delay
      setTimeout(() => {
        cleanupReceiptImage(imageUri);
      }, 5000);
    } catch (error) {
      console.error('Error sharing receipt:', error);
      Alert.alert(
        'Share Failed',
        'Could not generate receipt. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsGeneratingReceipt(false);
    }
  };

  const handleCopyAccountId = () => {
    if (user) {
      copyAccountInfo(user.userId, user.displayName);
    }
  };

  const handlePrivacyPolicy = async () => {
    const url = 'https://keebuilder.notion.site/Privacy-Policy-for-Fidget-Tax-294397c1cfd980ccb722f06210333974';
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
    } else {
      Alert.alert('Error', 'Unable to open Privacy Policy');
    }
  };

  const handleTermsOfService = async () => {
    const url = 'https://keebuilder.notion.site/Terms-of-Service-for-Fidget-Tax-294397c1cfd980f49c2fc31ea5d8377f';
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
    } else {
      Alert.alert('Error', 'Unable to open Terms of Service');
    }
  };

  const handleRelations = async () => {
    const email = 'support@keebuilder.com';
    const url = `mailto:${email}`;
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
    } else {
      Alert.alert('Error', 'Unable to open email client');
    }
  };

  const handleFreeTaps = async () => {
    const email = 'freetapspls@keebuilder.com';
    const url = `mailto:${email}`;
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
    } else {
      Alert.alert('Error', 'Unable to open email client');
    }
  };

  const handleClaimGrant = async () => {
    if (!user) return;

    try {
      // Force sync pending taps first to ensure server has latest balance
      const pendingTaps = tapSyncService.getPendingTaps();
      if (pendingTaps > 0) {
        await tapSyncService.forceSyncTaps(user.userId);
      }

      // Call claimTaps Cloud Function
      const claimTapsFunction = functionsInstance.httpsCallable('claimTaps');
      const result = await claimTapsFunction();
      const data = result.data as { success: boolean; newBalance: number; tapsAdded: number; error?: string };

      if (data.success) {
        // Refresh user data with suppressPurchaseEvent to avoid purchase alert
        await refreshUser(true, true);

        // Store the server-driven tapsAdded amount
        setGrantedTaps(data.tapsAdded);

        // Show UBI modal
        setShowLiquidityInjected(true);
      } else {
        Alert.alert('Grant Unavailable', data.error || 'Please try again later.');
      }
    } catch (error: any) {
      console.error('Error claiming grant:', error);

      if (error.code === 'resource-exhausted') {
        Alert.alert('Rate Limit', error.message);
      } else if (error.message?.includes('too soon') || error.message?.includes('Too soon')) {
        Alert.alert('Too Soon', 'You must wait 60 minutes between claims.');
      } else {
        Alert.alert('Error', 'Failed to claim grant. Please try again.');
      }
    }
  };

  // Use leaderboard context data when available (synced from leaderboard screen)
  // Fall back to user context data if leaderboard hasn't been visited yet
  const totalTaps = leaderboardData.lastUpdated
    ? leaderboardData.currentUserValue
    : (user?.totalTaps || 0);

  const totalSpentCents = leaderboardData.lastUpdated
    ? leaderboardData.currentUserSpentCents
    : (user?.totalSpentCents || 0);

  const totalSpent = totalSpentCents / 100;

  return (
    <View style={globalStyles.container}>
      {/* Touch Grass Alert */}
      <TouchGrassAlert
        visible={showTouchGrassAlert}
        onDismiss={() => setShowTouchGrassAlert(false)}
      />

      {/* Liquidity Injected Modal */}
      <LiquidityInjectedModal
        visible={showLiquidityInjected}
        onDismiss={() => setShowLiquidityInjected(false)}
        tapsAdded={grantedTaps}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Hidden receipt view for image generation - must be in layout tree */}
        {user && (
          <View style={styles.hiddenReceiptContainer}>
            <ReceiptView
              ref={receiptViewRef}
              displayName={user.displayName}
              totalTaps={totalTaps}
              totalSpentCents={totalSpentCents}
              rank={leaderboardData.currentUserRank}
              userId={user.userId}
              totalUsers={leaderboardData.totalUsers || 1}
            />
          </View>
        )}

        <View style={styles.header}>
          <GradientText style={styles.title}>CONSUME</GradientText>
          <Text style={styles.subtitle}>Changing the world one tap at a time.</Text>
        </View>

        {/* User Info Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>INVESTOR PROFILE</Text>
          <View style={styles.displayNameContainer}>
            <Text style={styles.displayName}>{user?.displayName || 'Anonymous Tapper'}</Text>
            <Text style={styles.displayNameSubtext}>Your digital legacy.</Text>
          </View>
        </View>

        {/* Stats Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>TAP REPORT</Text>

          <View style={styles.statRow}>
            <Text style={styles.statLabel}>💼 Useful Taps</Text>
            <Text style={styles.statValue}>{totalTaps.toLocaleString()} taps</Text>
          </View>

          <View style={styles.statRow}>
            <Text style={styles.statLabel}>💸 Contributed</Text>
            <Text style={styles.statValue}>${totalSpent.toFixed(2)}</Text>
          </View>

          <View style={styles.statRow}>
            <Text style={styles.statLabel}>🥇 Position</Text>
            <Text style={styles.statValue}>
              {leaderboardData.currentUserRank !== null && leaderboardData.currentUserRank <= 100
                ? `#${leaderboardData.currentUserRank}`
                : 'Unranked'}
            </Text>
          </View>

          <View style={styles.statRow}>
            <Text style={styles.statLabel}>🎨 Aesthetics</Text>
            <Text style={styles.statValue}>
              {COSMETIC_SKINS.find(s => s.id === currentSkin)?.emoji || '💼'}
            </Text>
          </View>
        </View>

        {/* Federal Grant Button */}
        <FederalGrantButton
          lastSuccessfulClaimTap={user?.lastSuccessfulClaimTap || null}
          onClaim={handleClaimGrant}
        />

        {/* Share Button */}
        <Pressable
          style={[styles.shareButton, isGeneratingReceipt && styles.shareButtonDisabled]}
          onPress={handleShareStats}
          disabled={isGeneratingReceipt}
        >
          {isGeneratingReceipt ? (
            <>
              <ActivityIndicator size="small" color={Colors.foreground} />
              <Text style={styles.shareButtonText}>GENERATING...</Text>
            </>
          ) : (
            <>
              <Text style={styles.shareButtonText}>📑 DISCLOSURE</Text>
              <Text style={styles.shareButtonSubtext}>Export Statement</Text>
            </>
          )}
        </Pressable>

        {/* Skins Section */}
        <SkinSelector totalTaps={user?.totalTaps || 0} />

        {/* Touch Grass Button */}
        <Pressable style={styles.touchGrassButton} onPress={handleTouchGrass}>
          <Text style={styles.touchGrassText}>🌱 TOUCH GRASS</Text>
          <Text style={styles.touchGrassSubtext}>(go outside please)</Text>
        </Pressable>

        {/* Tax Evasion Toggle */}
        <Pressable
          style={[
            styles.taxEvasionButton,
            isTaxEvading && styles.taxEvasionButtonActive
          ]}
          onPress={handleTaxEvasionToggle}
        >
          <Text style={[styles.taxEvasionText, !isTaxEvading && { color: '#FFFFFF' }]}>
            {isTaxEvading ? '💀 TAX EVASION' : '🫡 LOCKED IN'}
          </Text>
          <Text style={styles.taxEvasionSubtext}>
            {isTaxEvading ? '(fidgeting mode)' : '(full game mode)'}
          </Text>
        </Pressable>

        {/* Settings Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>COMPLIANCE & LEGAL</Text>

          <Pressable style={styles.settingRow} onPress={handlePrivacyPolicy}>
            <Text style={styles.settingText}>Privacy Policy</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          <View style={styles.divider} />

          <Pressable style={styles.settingRow} onPress={handleTermsOfService}>
            <Text style={styles.settingText}>Terms of Service</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          <View style={styles.divider} />

          <Pressable style={styles.settingRow} onPress={handleRelations}>
            <Text style={styles.settingText}>Relations</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          <View style={styles.divider} />

          <Pressable style={styles.settingRow} onPress={handleCopyAccountId}>
            <Text style={styles.settingText}>Copy My Anonymous ID</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          <View style={styles.divider} />

          <Pressable style={styles.settingRow} onPress={handleFreeTaps}>
            <Text style={styles.settingText}>Want Free Taps? 👀</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        </View>

        {/* Sound Toggle */}
        <Pressable
          style={[
            styles.soundToggleButton,
            !isSoundEnabled && styles.soundToggleButtonOff
          ]}
          onPress={handleSoundToggle}
        >
          <Text style={styles.soundToggleText}>
            {isSoundEnabled ? '🔊 SOUND ON' : '🔇 SOUND OFF'}
          </Text>
          <Text style={styles.soundToggleSubtext}>
            {isSoundEnabled ? '(tap sounds enabled)' : '(silent mode)'}
          </Text>
        </Pressable>

        <Text style={styles.version}>v1.0 — Engineered for maximum engagement</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  hiddenReceiptContainer: {
    position: 'absolute',
    left: -10000, // Off-screen but still in layout tree
    top: 0,
    opacity: 0,
  },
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
    textTransform: 'uppercase',
    letterSpacing: moderateScale(3),
    marginBottom: Spacing.xs,
  },
  subtitle: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
    fontStyle: 'italic',
  },
  card: {
    backgroundColor: Colors.cardBackground,
    borderRadius: moderateScale(20),
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    borderWidth: moderateScale(2),
    borderColor: Colors.borderDim,
  },
  cardTitle: {
    fontSize: Typography.xs,
    fontWeight: Typography.extrabold,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: moderateScale(2),
    paddingBottom: Spacing.xs,
    borderBottomWidth: moderateScale(2),
    borderBottomColor: Colors.borderDim,
  },
  displayNameContainer: {
    marginBottom: Spacing.md,
  },
  displayName: {
    fontSize: Typography.lg,
    fontWeight: Typography.extrabold,
    color: Colors.background,
    marginBottom: Spacing.sm,
    backgroundColor: Colors.accent,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderRadius: moderateScale(12),
    overflow: 'hidden',
    textAlign: 'center',
  },
  displayNameSubtext: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
    fontStyle: 'italic',
    textAlign: 'right',
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  statLabel: {
    fontSize: Typography.base,
    color: Colors.textSecondary,
    fontWeight: Typography.semibold,
  },
  statValue: {
    fontSize: Typography.lg,
    fontWeight: Typography.extrabold,
    color: Colors.textNeon,
  },
  shareButton: {
    backgroundColor: Colors.primary,
    borderRadius: moderateScale(20),
    padding: Spacing.lg,
    alignItems: 'center',
    marginBottom: Spacing.lg,
    borderWidth: moderateScale(2),
    borderColor: Colors.primaryLight,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: moderateScale(10),
    elevation: 8,
  },
  shareButtonDisabled: {
    opacity: 0.6,
  },
  shareButtonText: {
    fontSize: Typography.xxl,
    fontWeight: Typography.extrabold,
    color: Colors.foreground,
    textTransform: 'uppercase',
    letterSpacing: moderateScale(2),
  },
  shareButtonSubtext: {
    fontSize: Typography.sm,
    color: Colors.foreground,
    fontStyle: 'italic',
    marginTop: Spacing.xs,
  },
  touchGrassButton: {
    backgroundColor: Colors.secondary,
    borderRadius: moderateScale(20),
    padding: Spacing.lg,
    alignItems: 'center',
    marginBottom: Spacing.lg,
    borderWidth: moderateScale(2),
    borderColor: Colors.secondaryLight,
    shadowColor: Colors.secondary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: moderateScale(10),
    elevation: 8,
  },
  touchGrassText: {
    fontSize: Typography.xxl,
    fontWeight: Typography.extrabold,
    color: Colors.background,
    textTransform: 'uppercase',
    letterSpacing: moderateScale(2),
  },
  touchGrassSubtext: {
    fontSize: Typography.sm,
    color: Colors.background,
    fontStyle: 'italic',
    marginTop: Spacing.xs,
  },
  taxEvasionButton: {
    backgroundColor: Colors.cardBackground,
    borderRadius: moderateScale(20),
    padding: Spacing.lg,
    alignItems: 'center',
    marginBottom: Spacing.lg,
    borderWidth: moderateScale(2),
    borderColor: Colors.borderDim,
  },
  taxEvasionButtonActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E0E0E0',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: moderateScale(10),
    elevation: 8,
  },
  taxEvasionText: {
    fontSize: Typography.xxl,
    fontWeight: Typography.extrabold,
    color: Colors.background,
    textTransform: 'uppercase',
    letterSpacing: moderateScale(2),
  },
  taxEvasionSubtext: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
    fontStyle: 'italic',
    marginTop: Spacing.xs,
  },
  soundToggleButton: {
    backgroundColor: Colors.cardBackground,
    borderRadius: moderateScale(20),
    padding: Spacing.lg,
    alignItems: 'center',
    marginBottom: Spacing.lg,
    borderWidth: moderateScale(2),
    borderColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: moderateScale(8),
    elevation: 6,
  },
  soundToggleButtonOff: {
    backgroundColor: Colors.cardBackground,
    borderColor: Colors.borderDim,
    shadowColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  soundToggleText: {
    fontSize: Typography.xxl,
    fontWeight: Typography.extrabold,
    color: Colors.textNeon,
    textTransform: 'uppercase',
    letterSpacing: moderateScale(2),
  },
  soundToggleSubtext: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
    fontStyle: 'italic',
    marginTop: Spacing.xs,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  settingText: {
    fontSize: Typography.base,
    color: Colors.textPrimary,
  },
  chevron: {
    fontSize: Typography.xl,
    color: Colors.textSecondary,
  },
  divider: {
    height: moderateScale(1),
    backgroundColor: Colors.borderDim,
    marginVertical: Spacing.xs,
  },
  version: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: Spacing.sm,
    fontStyle: 'italic',
  },
  versionSubtext: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: Spacing.xs,
    fontStyle: 'italic',
  },
});
