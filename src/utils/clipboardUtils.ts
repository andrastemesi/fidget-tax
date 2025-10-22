import { Platform, Alert } from 'react-native';
import * as Clipboard from 'expo-clipboard';

/**
 * Copies text to clipboard with platform-specific visual confirmation
 * @param text - The text to copy to clipboard
 * @param successMessage - Optional custom success message (default: "Copied to clipboard!")
 */
export async function copyToClipboard(
  text: string,
  successMessage: string = 'Copied to clipboard!'
): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      // Use Web Clipboard API
      await navigator.clipboard.writeText(text);
      alert(successMessage);
    } else {
      // Use Expo Clipboard for mobile
      await Clipboard.setStringAsync(text);
      Alert.alert('Success', successMessage);
    }
  } catch (error) {
    console.error('Failed to copy to clipboard:', error);
    const errorMessage = 'Failed to copy to clipboard. Please try again.';

    if (Platform.OS === 'web') {
      alert(errorMessage);
    } else {
      Alert.alert('Error', errorMessage);
    }
  }
}

/**
 * Copies user's anonymous ID and display name to clipboard
 * @param userId - The Firebase UID
 * @param displayName - The user's display name
 */
export async function copyAccountInfo(
  userId: string,
  displayName: string
): Promise<void> {
  const accountInfo = `Account ID: ${userId}\nUsername: ${displayName}`;
  await copyToClipboard(
    accountInfo,
    'Account information copied! Use this when requesting account deletion.'
  );
}
