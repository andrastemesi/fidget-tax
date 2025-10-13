import { useState } from 'react';
import { Pressable, Text, StyleSheet, Alert, Linking, Platform, ActivityIndicator, View } from 'react-native';
import Share from 'react-native-share';
import { VideoGenerationService } from '../services/videoGenerationService';
import { Colors, Spacing, Typography } from '../constants/theme';

interface ShareToTikTokButtonProps {
  userStats: {
    rank: number | null;
    totalTaps: number;
    totalSpent: number;
    displayName: string;
  };
  onShareStart?: () => void;
  onShareComplete?: () => void;
  onShareError?: (error: Error) => void;
}

export default function ShareToTikTokButton({
  userStats,
  onShareStart,
  onShareComplete,
  onShareError,
}: ShareToTikTokButtonProps) {
  const [isGenerating, setIsGenerating] = useState(false);

  const handleShare = async () => {
    try {
      setIsGenerating(true);
      onShareStart?.();

      console.log('📱 Generating viral video...');

      // Generate video with stats
      const videoPath = await VideoGenerationService.generateShareVideo(userStats);

      console.log('✅ Video ready:', videoPath);

      // Try TikTok deep link first
      const tiktokUrl = Platform.select({
        ios: 'tiktok://post',
        android: 'tiktok://post',
      });

      // Check if TikTok is installed
      const canOpenTikTok = await Linking.canOpenURL(tiktokUrl || '');

      if (canOpenTikTok) {
        console.log('🎵 Opening TikTok...');

        // Share to TikTok
        const shareOptions = {
          title: 'Share to TikTok',
          message: `Deployed $${(userStats.totalSpent / 100).toFixed(2)} in capital via Fidget Tax 📊 #AttentionEconomy`,
          url: `file://${videoPath}`,
          type: 'video/mp4',
          social: Share.Social.TIKTOK,
        };

        await Share.shareSingle(shareOptions);
      } else {
        // TikTok not installed - use system share
        console.log('📤 TikTok not installed, using system share...');

        const shareOptions = {
          title: 'Share My Performance',
          message: `Invested $${(userStats.totalSpent / 100).toFixed(2)} in the most prestigious tapping experience 💼`,
          url: `file://${videoPath}`,
          type: 'video/mp4',
        };

        await Share.open(shareOptions);
      }

      onShareComplete?.();

      // Clean up old videos after successful share
      setTimeout(() => {
        VideoGenerationService.cleanupOldVideos();
      }, 5000);
    } catch (error: any) {
      console.error('❌ Share error:', error);

      // Check if user cancelled
      if (error.message?.includes('User did not share')) {
        console.log('User cancelled share');
      } else {
        Alert.alert(
          'Share Failed',
          'Could not generate or share video. Make sure you have video assets in the app.',
          [{ text: 'OK' }]
        );
        onShareError?.(error);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Pressable
      style={({ pressed }) => [
        styles.button,
        pressed && styles.buttonPressed,
        isGenerating && styles.buttonDisabled,
      ]}
      onPress={handleShare}
      disabled={isGenerating}
    >
      {isGenerating ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={Colors.textPrimary} />
          <Text style={styles.buttonText}>Generating...</Text>
        </View>
      ) : (
        <>
          <Text style={styles.buttonIcon}>📹</Text>
          <Text style={styles.buttonText}>BROADCAST TO 🎵 TIKTOK</Text>
          <Text style={styles.buttonSubtext}>Share your performance metrics</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: Colors.cardBackground,
    borderWidth: 3,
    borderColor: Colors.primary,
    borderRadius: 16,
    padding: Spacing.lg,
    alignItems: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 10,
  },
  buttonPressed: {
    opacity: 0.7,
    transform: [{ scale: 0.98 }],
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonIcon: {
    fontSize: 40,
    marginBottom: Spacing.xs,
  },
  buttonText: {
    fontSize: Typography.lg,
    fontWeight: Typography.extrabold,
    color: Colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  buttonSubtext: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    marginTop: Spacing.xs,
    fontStyle: 'italic',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
});
