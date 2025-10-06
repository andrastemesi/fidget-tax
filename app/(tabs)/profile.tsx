import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { globalStyles } from '../../src/constants/styles';
import { Colors, Spacing, Typography, BorderRadius } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import GradientText from '../../src/components/GradientText';
import SkinSelector from '../../src/components/SkinSelector';
import { shareStats } from '../../src/utils/shareStats';

export default function ProfileScreen() {
  const { user } = useAuth();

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
          <GradientText style={styles.title}>COMSUMER STATS</GradientText>
          <Text style={styles.subtitle}>changing the world one tap a time</Text>
        </View>

        {/* User Info Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>WHO YOU ARE</Text>
          <Text style={styles.displayName}>{user?.displayName || 'Anonymous Tapper'}</Text>
          <Text style={styles.displayNameSubtext}>nobody will remember this</Text>
          <Pressable style={styles.editButton}>
            <Text style={styles.editButtonText}>Change Name (Why?)</Text>
          </Pressable>
        </View>

        {/* Stats Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>WALL OF REGRET</Text>

          <View style={styles.statRow}>
            <Text style={styles.statLabel}>💀 Life Choices</Text>
            <Text style={styles.statValue}>{user?.totalTaps || 0} taps</Text>
          </View>

          <View style={styles.statRow}>
            <Text style={styles.statLabel}>💸 Money Wasted</Text>
            <GradientText style={styles.statValue}>${totalSpent.toFixed(2)}</GradientText>
          </View>

          <View style={styles.statRow}>
            <Text style={styles.statLabel}>🏆 Rank</Text>
            <Text style={styles.statValue}>Not even close</Text>
          </View>

          <View style={styles.statRow}>
            <Text style={styles.statLabel}>📅 Days Active</Text>
            <Text style={styles.statValue}>Too many</Text>
          </View>
        </View>

        {/* Share Button */}
        <Pressable style={styles.shareButton} onPress={handleShareStats}>
          <Text style={styles.shareButtonText}>📱 SHARE YOUR SHAME</Text>
          <Text style={styles.shareButtonSubtext}>post to TikTok, embarrass yourself</Text>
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
          <Text style={styles.cardTitle}>BORING STUFF</Text>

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
            <Text style={styles.settingText}>Terms (You Won't Read)</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          <View style={styles.divider} />

          <Pressable style={styles.settingRow}>
            <Text style={styles.settingText}>Support (lol)</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        </View>

        <Text style={styles.version}>v1.0.0 - built with bad ideas</Text>
        <Text style={styles.versionSubtext}>© 2025 Financially Irresponsible LLC</Text>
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
    marginBottom: Spacing.md,
  },
  editButton: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: Colors.primary,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.md,
  },
  editButtonText: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.primary,
    textTransform: 'uppercase',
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
