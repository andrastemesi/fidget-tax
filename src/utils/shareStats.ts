import * as Sharing from 'expo-sharing';
import { Share, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';

interface ShareStatsParams {
  totalTaps: number;
  totalSpent: number; // in dollars
  rank?: number;
  displayName: string;
}

export async function shareStats({
  totalTaps,
  totalSpent,
  rank,
  displayName,
}: ShareStatsParams) {
  const shareText = generateShareText({ totalTaps, totalSpent, rank, displayName });

  try {
    if (Platform.OS === 'web') {
      // For web, use Web Share API if available
      if (navigator.share) {
        await navigator.share({
          title: 'Fidget Tax - My Shame',
          text: shareText,
        });
      } else {
        // Fallback: copy to clipboard
        await navigator.clipboard.writeText(shareText);
        alert('Stats copied to clipboard!');
      }
    } else {
      // For mobile, use React Native Share
      await Share.share({
        message: shareText,
        title: 'Fidget Tax - My Shame',
      });
    }
  } catch (error) {
    console.error('Error sharing:', error);
  }
}

function generateShareText({
  totalTaps,
  totalSpent,
  rank,
  displayName,
}: ShareStatsParams): string {
  const messages = [
    `💸 FIDGET TAX - WALL OF SHAME 💸\n`,
    `\n`,
    `I just wasted $${totalSpent.toFixed(2)} tapping my phone ${totalTaps.toLocaleString()} times.\n`,
    `\n`,
    rank ? `🏆 Rank: #${rank} (certified down bad)\n` : '',
    `\n`,
    `I have a problem.\n`,
    `\n`,
    `Download Fidget Tax and waste your money too 💀`,
  ];

  return messages.join('');
}

// Alternative: Share with a specific achievement
export async function shareAchievement(
  achievementTitle: string,
  achievementDesc: string,
  emoji: string
) {
  const shareText = `${emoji} ACHIEVEMENT UNLOCKED ${emoji}\n\n${achievementTitle}\n${achievementDesc}\n\n💸 FIDGET TAX 💸\nThe most expensive game you'll ever regret`;

  try {
    if (Platform.OS === 'web') {
      if (navigator.share) {
        await navigator.share({
          title: 'Fidget Tax - Achievement',
          text: shareText,
        });
      } else {
        await navigator.clipboard.writeText(shareText);
        alert('Achievement copied to clipboard!');
      }
    } else {
      await Share.share({
        message: shareText,
        title: 'Fidget Tax - Achievement',
      });
    }
  } catch (error) {
    console.error('Error sharing achievement:', error);
  }
}

/**
 * Share receipt image with caption
 */
export async function shareReceiptImage(imageUri: string, stats: ShareStatsParams) {
  const caption = `💸 ACTIVITY STATEMENT 💸\n\nDeployed $${stats.totalSpent.toFixed(2)} in capital via ${stats.totalTaps.toLocaleString()} strategic taps.\n\n#FidgetTax #MarketEngagement`;

  try {
    if (Platform.OS === 'web') {
      // Web: Download the image
      if (navigator.share && 'canShare' in navigator) {
        try {
          // Try to share the file if supported
          const response = await fetch(imageUri);
          const blob = await response.blob();
          const file = new File([blob], 'fidget_tax_receipt.png', { type: 'image/png' });

          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: 'Fidget Tax - Activity Statement',
              text: caption,
              files: [file],
            });
            return;
          }
        } catch (shareError) {
          console.warn('Web Share API with files not supported, falling back to download');
        }
      }

      // Fallback: Download the image
      const link = document.createElement('a');
      link.href = imageUri;
      link.download = 'fidget_tax_receipt.png';
      link.click();
      alert('Receipt downloaded! Share it on your favorite social platform.');
    } else {
      // Mobile: Use expo-sharing for image sharing
      console.log('📤 Sharing receipt image via expo-sharing...');

      // Check if sharing is available
      const isAvailable = await Sharing.isAvailableAsync();
      if (!isAvailable) {
        throw new Error('Sharing is not available on this device');
      }

      // Share the image - expo-sharing handles the native share dialog
      await Sharing.shareAsync(imageUri, {
        mimeType: 'image/png',
        dialogTitle: 'Share Your Activity Statement',
        UTI: 'public.png',
      });

      console.log('✅ Share completed');
    }
  } catch (error: any) {
    console.error('Error sharing receipt image:', error);
    throw error;
  }
}

/**
 * Clean up temporary receipt image file
 */
export async function cleanupReceiptImage(imageUri: string) {
  try {
    if (imageUri && imageUri.startsWith('file://')) {
      const fileInfo = await FileSystem.getInfoAsync(imageUri);
      if (fileInfo.exists) {
        await FileSystem.deleteAsync(imageUri, { idempotent: true });
        console.log('🧹 Cleaned up receipt image:', imageUri);
      }
    }
  } catch (error) {
    console.warn('Failed to cleanup receipt image:', error);
  }
}
