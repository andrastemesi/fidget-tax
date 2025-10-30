import { View, Text, StyleSheet, ScrollView, Pressable, Alert, Linking } from 'react-native';
import { useState } from 'react';
import { globalStyles } from '../../src/constants/styles';
import { Colors, Spacing, Typography, BorderRadius } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { useSkins } from '../../src/contexts/SkinsContext';
import { useLeaderboardData } from '../../src/contexts/LeaderboardContext';
import GradientText from '../../src/components/GradientText';
import SkinSelector from '../../src/components/SkinSelector';
import TouchGrassAlert from '../../src/components/TouchGrassAlert';
import { shareStats } from '../../src/utils/shareStats';
import { COSMETIC_SKINS } from '../../src/constants/chaos';
import { copyAccountInfo } from '../../src/utils/clipboardUtils';

export default function ProfileScreen() {
  const { user } = useAuth();
  const { currentSkin } = useSkins();
  const { leaderboardData } = useLeaderboardData();
  const [showTouchGrassAlert, setShowTouchGrassAlert] = useState(false);

  // Use rank from shared context (updated when user visits leaderboard)

  const handleTouchGrass = () => {
    setShowTouchGrassAlert(true);
  };

  const handleShareStats = () => {
    if (user) {
      shareStats({
        totalTaps: user.totalTaps,
        totalSpent: user.totalSpentCents / 100,
        displayName: user.displayName,
      });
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

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <GradientText style={styles.title}>CONSUME</GradientText>
          <Text style={styles.subtitle}>Changing the world one tap at a time.</Text>
        </View>

        {/* User Info Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>INVESTOR PROFILE</Text>
          <Text style={styles.displayName}>{user?.displayName || 'Anonymous Tapper'}</Text>
          <Text style={styles.displayNameSubtext}>Your digital legacy.</Text>
        </View>

        {/* Stats Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>QUARTERLY TAP REPORT</Text>

          <View style={styles.statRow}>
            <Text style={styles.statLabel}>💼 Useful Taps</Text>
            <Text style={styles.statValue}>{totalTaps.toLocaleString()} taps</Text>
          </View>

          <View style={styles.statRow}>
            <Text style={styles.statLabel}>💸 Contributed</Text>
            <GradientText style={styles.statValue}>${totalSpent.toFixed(2)}</GradientText>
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
            <Text style={styles.statLabel}>🎨 Current Aesthetic</Text>
            <Text style={styles.statValue}>
              {COSMETIC_SKINS.find(s => s.id === currentSkin)?.emoji || '💼'}
            </Text>
          </View>
        </View>

        {/* Share Button */}
        <Pressable style={styles.shareButton} onPress={handleShareStats}>
          <Text style={styles.shareButtonText}>📱 DISCLOSURE</Text>
          <Text style={styles.shareButtonSubtext}>Broadcast to TikTok</Text>
        </Pressable>

        {/* Skins Section */}
        <SkinSelector totalTaps={totalTaps} />

        {/* Touch Grass Button */}
        <Pressable style={styles.touchGrassButton} onPress={handleTouchGrass}>
          <Text style={styles.touchGrassText}>🌱 TOUCH GRASS</Text>
          <Text style={styles.touchGrassSubtext}>(go outside please)</Text>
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

          <Pressable style={styles.settingRow} onPress={handleCopyAccountId}>
            <Text style={styles.settingText}>Copy My Anonymous ID</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          <View style={styles.divider} />

          <Pressable style={styles.settingRow} onPress={handleRelations}>
            <Text style={styles.settingText}>Relations</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        </View>

        <Text style={styles.version}>v1.0 — Engineered for maximum engagement</Text>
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
    textTransform: 'uppercase',
    letterSpacing: 3,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
    fontStyle: 'italic',
  },
  card: {
    backgroundColor: Colors.cardBackground,
    borderRadius: 20,
    padding: Spacing.xl,
    marginBottom: Spacing.lg,
    borderWidth: 2,
    borderColor: Colors.borderDim,
  },
  cardTitle: {
    fontSize: Typography.xs,
    fontWeight: Typography.extrabold,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 2,
    paddingBottom: Spacing.xs,
    borderBottomWidth: 2,
    borderBottomColor: Colors.borderDim,
  },
  displayName: {
    fontSize: Typography.lg,
    fontWeight: Typography.extrabold,
    color: Colors.background,
    marginBottom: Spacing.xs,
    backgroundColor: Colors.accent,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 8,
    overflow: 'hidden',
    alignSelf: 'flex-start',
  },
  displayNameSubtext: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
    fontStyle: 'italic',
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
    borderRadius: 20,
    padding: Spacing.xl,
    alignItems: 'center',
    marginBottom: Spacing.lg,
    borderWidth: 2,
    borderColor: Colors.primaryLight,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  shareButtonText: {
    fontSize: Typography.xxl,
    fontWeight: Typography.extrabold,
    color: Colors.foreground,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  shareButtonSubtext: {
    fontSize: Typography.sm,
    color: Colors.foreground,
    fontStyle: 'italic',
    marginTop: Spacing.xs,
  },
  touchGrassButton: {
    backgroundColor: Colors.secondary,
    borderRadius: 20,
    padding: Spacing.xl,
    alignItems: 'center',
    marginBottom: Spacing.lg,
    borderWidth: 2,
    borderColor: Colors.secondaryLight,
    shadowColor: Colors.secondary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  touchGrassText: {
    fontSize: Typography.xxl,
    fontWeight: Typography.extrabold,
    color: Colors.background,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  touchGrassSubtext: {
    fontSize: Typography.sm,
    color: Colors.background,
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
    height: 1,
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
