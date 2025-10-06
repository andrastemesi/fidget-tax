import * as Sharing from 'expo-sharing';
import { Share, Platform } from 'react-native';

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
