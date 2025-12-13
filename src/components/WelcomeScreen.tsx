import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useState } from 'react';
import { Colors, Spacing, Typography } from '../constants/theme';
import GradientText from './GradientText';

interface WelcomeScreenProps {
  onContinue: () => void;
}

export default function WelcomeScreen({ onContinue }: WelcomeScreenProps) {
  const [isClosing, setIsClosing] = useState(false);

  const handleContinue = () => {
    setIsClosing(true);
    onContinue();
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        {/* Main Title */}
        <GradientText style={styles.title}>
          FUNDED
        </GradientText>

        {/* Main Message Box */}
        <View style={styles.messageBox}>
          <Text style={styles.emoji}>🎁</Text>

          <Text style={styles.heading}>
            WELCOME GIFT
          </Text>

          <Text style={styles.bodyText}>
            You've received{' '}
            <Text style={styles.highlight}>$0.10</Text>
            {' '}(10 deluxe taps) to get started.
          </Text>

          <View style={styles.divider} />

          <Text style={styles.bodyText}>
            This amount is{' '}
            <Text style={styles.highlightWarning}>non-refundable</Text>
            {' '}and must be tapped away.
          </Text>

          <Text style={styles.footerText}>
            Every tap costs exactly $0.01
          </Text>
        </View>

        {/* Continue Button */}
        <Pressable
          style={({ pressed }) => [
            styles.button,
            (pressed || isClosing) && { opacity: 0.7 }
          ]}
          onPress={handleContinue}
          disabled={isClosing}
        >
          <Text style={styles.buttonText}>
            COMMENCE OPERATIONS
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    width: '100%',
    maxWidth: 500,
    padding: Spacing.xl,
  },
  title: {
    fontSize: Typography.huge,
    fontWeight: Typography.extrabold,
    textAlign: 'center',
    marginBottom: Spacing.xxl,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  messageBox: {
    backgroundColor: Colors.cardBackground,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: Colors.primary,
    padding: Spacing.xl,
    marginBottom: Spacing.xl,
  },
  emoji: {
    fontSize: 48,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  heading: {
    fontSize: Typography.xl,
    fontWeight: Typography.extrabold,
    color: Colors.primary,
    textAlign: 'center',
    marginBottom: Spacing.md,
    letterSpacing: 1,
  },
  bodyText: {
    fontSize: Typography.base,
    color: Colors.textPrimary,
    lineHeight: 24,
    textAlign: 'center',
  },
  highlight: {
    color: Colors.textNeon,
    fontWeight: Typography.bold,
  },
  highlightWarning: {
    color: Colors.primary,
    fontWeight: Typography.bold,
    textTransform: 'uppercase',
  },
  divider: {
    height: 2,
    backgroundColor: Colors.borderDim,
    marginVertical: Spacing.lg,
  },
  footerText: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    fontStyle: 'italic',
    marginTop: Spacing.md,
  },
  button: {
    backgroundColor: Colors.primary,
    borderRadius: 16,
    padding: Spacing.lg,
    alignItems: 'center',
    marginBottom: Spacing.md,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  buttonText: {
    fontSize: Typography.lg,
    fontWeight: Typography.extrabold,
    color: Colors.background,
    letterSpacing: 1,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
});
