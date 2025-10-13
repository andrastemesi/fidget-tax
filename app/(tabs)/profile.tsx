import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { useState, useEffect } from 'react';
import { globalStyles } from '../../src/constants/styles';
import { Colors, Spacing, Typography, BorderRadius } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { useSkins } from '../../src/contexts/SkinsContext';
import GradientText from '../../src/components/GradientText';
import SkinSelector from '../../src/components/SkinSelector';
import { shareStats } from '../../src/utils/shareStats';
import { getUserRank } from '../../src/services/leaderboardService';
import { COSMETIC_SKINS } from '../../src/constants/chaos';

export default function ProfileScreen() {
  const { user } = useAuth();
  const { currentSkin } = useSkins();
  const [userRank, setUserRank] = useState<number | null>(null);

  // Fetch user rank
  useEffect(() => {
    const fetchRank = async () => {
      if (user) {
        const rankData = await getUserRank('allTimeTaps');
        setUserRank(rankData.rank);
      }
    };
    fetchRank();
  }, [user]);

  const handleTouchGrass = () => {
    Alert.alert(
      'Touch Grass',
      'No. Keep tapping.',
      [{ text: 'okay 😔', style: 'cancel' }]
    );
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

  const totalSpent = user ? user.totalSpentCents / 100 : 0;

  return (
    <View style={globalStyles.container}>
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
            <Text style={styles.statValue}>{user?.totalTaps || 0} taps</Text>
          </View>

          <View style={styles.statRow}>
            <Text style={styles.statLabel}>💸 You've Spent</Text>
            <GradientText style={styles.statValue}>${totalSpent.toFixed(2)}</GradientText>
          </View>

          <View style={styles.statRow}>
            <Text style={styles.statLabel}>📈 Market Position</Text>
            <Text style={styles.statValue}>
              {userRank !== null && userRank <= 100 ? `#${userRank}` : 'Unranked'}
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
          <Text style={styles.shareButtonText}>📱 DISCLOSE FINANCES</Text>
          <Text style={styles.shareButtonSubtext}>Broadcast to TikTok</Text>
        </Pressable>

        {/* Skins Section */}
        <SkinSelector totalTaps={user?.totalTaps || 0} />

        {/* Touch Grass Button */}
        <Pressable style={styles.touchGrassButton} onPress={handleTouchGrass}>
          <Text style={styles.touchGrassText}>🌱 TOUCH GRASS</Text>
          <Text style={styles.touchGrassSubtext}>(go outside please)</Text>
        </Pressable>

        {/* Settings Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>COMPLIANCE & LEGAL</Text>

          <Pressable style={styles.settingRow}>
            <Text style={styles.settingText}>Restore Purchases</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          <View style={styles.divider} />

          <Pressable style={styles.settingRow}>
            <Text style={styles.settingText}>Privacy Policy</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          <View style={styles.divider} />

          <Pressable style={styles.settingRow}>
            <Text style={styles.settingText}>Terms of Service</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          <View style={styles.divider} />

          <Pressable style={styles.settingRow}>
            <Text style={styles.settingText}>Relations</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        </View>

        <Text style={styles.version}>v1.0.0 — Engineered for maximum engagement</Text>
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
    marginBottom: Spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  displayName: {
    fontSize: Typography.xxxl,
    fontWeight: Typography.extrabold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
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
    fontSize: Typography.xl,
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
    textAlign: 'center',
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
    marginTop: Spacing.xl,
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
