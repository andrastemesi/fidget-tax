import { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Colors, Spacing, Typography } from '../constants/theme';
import GradientText from './GradientText';
import SafeModal from './SafeModal';
import { useShakeDetection } from '../hooks/useShakeDetection';

interface TaxAuditModalProps {
  visible: boolean;
  onEscape: () => void;
  requiredShakes?: number;
}

export default function TaxAuditModal({
  visible,
  onEscape,
  requiredShakes = 6
}: TaxAuditModalProps) {
  const { shakeCount, resetShakeCount, isAvailable } = useShakeDetection({
    threshold: 1.9,
    cooldownMs: 300,
    updateInterval: 100,
  });

  // Long press tracking for when accelerometer unavailable
  const [isPressing, setIsPressing] = useState(false);
  const [pressProgress, setPressProgress] = useState(0);
  const pressStartTimeRef = useRef<number>(0);
  const pressIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Handle press start
  const handlePressIn = () => {
    if (!isAvailable) {
      setIsPressing(true);
      pressStartTimeRef.current = Date.now();
      setPressProgress(0);

      // Light haptic on press start
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
        .catch(() => {});

      // Update progress every 50ms
      pressIntervalRef.current = setInterval(() => {
        const elapsed = Date.now() - pressStartTimeRef.current;
        const progress = Math.min(elapsed / 10000, 1); // 10 seconds = 100%

        setPressProgress(progress);

        if (progress >= 1) {
          // Success!
          if (pressIntervalRef.current) {
            clearInterval(pressIntervalRef.current);
          }
          setIsPressing(false);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)
            .catch(() => {});
          onEscape();
        }
      }, 50);
    }
  };

  // Handle press release
  const handlePressOut = () => {
    if (!isAvailable) {
      setIsPressing(false);
      setPressProgress(0);
      if (pressIntervalRef.current) {
        clearInterval(pressIntervalRef.current);
        pressIntervalRef.current = null;
      }
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pressIntervalRef.current) {
        clearInterval(pressIntervalRef.current);
      }
    };
  }, []);

  // Check if escape threshold reached
  useEffect(() => {
    if (visible && shakeCount >= requiredShakes) {
      // Success! Heavy haptic feedback
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)
        .catch((e) => console.warn('Haptics error:', e));

      // Reset shake count for next time
      resetShakeCount();

      // Call escape callback
      onEscape();
    }
  }, [shakeCount, requiredShakes, visible, onEscape, resetShakeCount]);

  // Reset shake count when modal becomes visible
  useEffect(() => {
    if (visible) {
      // Small delay to avoid detecting the modal opening motion as a shake
      setTimeout(() => {
        resetShakeCount();
      }, 100);
    }
  }, [visible, resetShakeCount]);

  const progressLabel = isAvailable
    ? `${shakeCount} / ${requiredShakes} shakes`
    : `${Math.round(pressProgress * 10)} / 10s hold`;

  // For hold mode, calculate how many segments should be filled
  const filledSegments = isAvailable
    ? shakeCount
    : Math.floor(pressProgress * requiredShakes);

  return (
    <SafeModal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {}} // Block back button - must shake/hold to escape!
    >
      <Pressable
        style={styles.overlay}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
      >
        <View style={styles.alertContainer}>
          {/* IRS Emoji */}
          <Text style={styles.emoji}>🔴</Text>

          {/* Title */}
          <GradientText style={styles.title}>TAX AUDIT</GradientText>

          {/* Message */}
          <Text style={styles.message}>
            Audit in progress.{'\n'}Your taps are frozen.
          </Text>

          {/* Instruction */}
          <View style={styles.instructionContainer}>
            <Text style={styles.instructionPrimary}>
              {isAvailable ? 'SHAKE TO ESCAPE' : 'HOLD TO ESCAPE'}
            </Text>
            {!isAvailable && (
              <Text style={styles.instructionSecondary}>
                Press and hold anywhere for 10 seconds
              </Text>
            )}
          </View>

          {/* Segmented Progress Bar */}
          <View style={styles.progressBarContainer}>
            {Array.from({ length: requiredShakes }).map((_, index) => (
              <View
                key={index}
                style={[
                  styles.progressSegment,
                  index < filledSegments && styles.progressSegmentFilled,
                ]}
              />
            ))}
          </View>

          {/* Progress Text */}
          <Text style={styles.progressText}>
            {progressLabel}
          </Text>

        </View>
      </Pressable>
    </SafeModal>
  );
}

const AUDIT_RED = '#DC143C'; // Crimson red

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 10, 15, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  alertContainer: {
    backgroundColor: Colors.cardBackground,
    borderRadius: 24,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 3,
    borderColor: AUDIT_RED,
    shadowColor: AUDIT_RED,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 15,
    minWidth: 280,
    maxWidth: 400,
  },
  emoji: {
    fontSize: 64,
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: Typography.xxxxl,
    fontWeight: Typography.extrabold,
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  message: {
    fontSize: Typography.lg,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
    lineHeight: 24,
  },
  instructionContainer: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  instructionPrimary: {
    fontSize: Typography.xxl,
    fontWeight: Typography.extrabold,
    color: AUDIT_RED,
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 3,
    textShadowColor: AUDIT_RED,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
    marginBottom: Spacing.xs,
  },
  instructionSecondary: {
    fontSize: Typography.base,
    fontWeight: Typography.semibold,
    color: Colors.textSecondary,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  instructionActive: {
    color: Colors.textNeon,
  },
  progressBarContainer: {
    flexDirection: 'row',
    width: '85%',
    height: 28,
    gap: 4,
    marginBottom: Spacing.md,
  },
  progressSegment: {
    flex: 1,
    height: '100%',
    backgroundColor: Colors.gray700,
    borderWidth: 2,
    borderColor: AUDIT_RED,
    borderRadius: 4,
  },
  progressSegmentFilled: {
    backgroundColor: AUDIT_RED,
    shadowColor: AUDIT_RED,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
  },
  progressText: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.xl,
  },
  lockIcon: {
    fontSize: 32,
    marginTop: Spacing.md,
  },
});
