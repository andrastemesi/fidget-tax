import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { Colors, Spacing, Typography } from '../constants/theme';
import { moderateScale } from '../utils/responsive';

interface FederalGrantButtonProps {
  lastSuccessfulClaimTap: Date | null;
  onClaim: () => Promise<void>;
}

export default function FederalGrantButton({ lastSuccessfulClaimTap, onClaim }: FederalGrantButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);

  // Calculate time remaining in minutes
  const calculateTimeRemaining = (lastClaimDate: Date | null): number => {
    if (!lastClaimDate) return 0; // Never claimed - available now
    const now = Date.now();
    const lastClaimMs = lastClaimDate.getTime();
    const cooldownMs = 60 * 60 * 1000; // 60 minutes
    const elapsedMs = now - lastClaimMs;
    const remainingMs = Math.max(0, cooldownMs - elapsedMs);
    return Math.ceil(remainingMs / 60000); // Return minutes
  };

  // Format countdown for display
  const formatCountdown = (minutes: number): string => {
    if (minutes < 1) return '< 1 min';
    return `${minutes} min`;
  };

  // Initialize countdown and update every minute
  useEffect(() => {
    // Calculate initial countdown
    setCountdown(calculateTimeRemaining(lastSuccessfulClaimTap));

    // Update countdown every 60 seconds
    const interval = setInterval(() => {
      setCountdown(calculateTimeRemaining(lastSuccessfulClaimTap));
    }, 60000); // Update every minute

    return () => clearInterval(interval);
  }, [lastSuccessfulClaimTap]);

  const isAvailable = countdown === 0;

  const handlePress = async () => {
    if (!isAvailable || isLoading) return;

    setIsLoading(true);
    try {
      await onClaim();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Pressable
      style={[
        styles.button,
        !isAvailable && styles.buttonDisabled,
      ]}
      onPress={handlePress}
      disabled={!isAvailable || isLoading}
    >
      {isLoading ? (
        <>
          <ActivityIndicator size="small" color={Colors.foreground} />
          <Text style={styles.buttonText}>AUDITING...</Text>
        </>
      ) : isAvailable ? (
        <>
          <Text style={styles.buttonText}>🏛️ FEDERAL GRANT</Text>
          <Text style={styles.buttonSubtext}>Universal Basic Engagement</Text>
        </>
      ) : (
        <>
          <Text style={[styles.buttonText, styles.buttonTextDisabled]}>🏛️ INELIGIBLE</Text>
          <Text style={[styles.buttonSubtext, styles.buttonSubtextDisabled]}>
            Claim UBE again in {formatCountdown(countdown)}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: Colors.bureaucraticBlue,
    borderRadius: moderateScale(20),
    padding: Spacing.lg,
    alignItems: 'center',
    marginBottom: Spacing.lg,
    borderWidth: moderateScale(2),
    borderColor: Colors.bureaucraticBlue,
    shadowColor: Colors.bureaucraticBlue,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: moderateScale(10),
    elevation: 8,
  },
  buttonDisabled: {
    opacity: 0.5,
    shadowOpacity: 0,
    elevation: 0,
  },
  buttonText: {
    fontSize: Typography.xxl,
    fontWeight: Typography.extrabold,
    color: Colors.foreground,
    textTransform: 'uppercase',
    letterSpacing: moderateScale(2),
    marginBottom: Spacing.xs,
  },
  buttonTextDisabled: {
    // No color override needed - opacity dims everything
  },
  buttonSubtext: {
    fontSize: Typography.sm,
    color: Colors.foreground,
    fontStyle: 'italic',
  },
  buttonSubtextDisabled: {
    // No color override needed - opacity dims everything
  },
});
