import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Colors, Spacing, Typography } from '../constants/theme';
import GradientText from './GradientText';
import SafeModal from './SafeModal';

interface LockedSkinAlertProps {
  visible: boolean;
  onDismiss: () => void;
  remaining: number;
  totalRequired: number;
}

export default function LockedSkinAlert({ visible, onDismiss, remaining, totalRequired }: LockedSkinAlertProps) {
  const isSyncing = remaining <= 0;

  return (
    <SafeModal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <Pressable style={styles.overlay} onPress={onDismiss}>
        <Pressable style={styles.alertContainer} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.emoji}>{isSyncing ? '⏳' : '🔒'}</Text>
          <GradientText style={styles.title}>{isSyncing ? 'Syncing' : 'Locked'}</GradientText>
          <Text style={styles.message}>
            {isSyncing
              ? 'Syncing your taps...'
              : `Need ${remaining.toLocaleString()} more taps to unlock`
            }
          </Text>
          {!isSyncing && (
            <Text style={styles.subMessage}>
              This skin will automatically unlock when you reach {totalRequired.toLocaleString()} total taps.
            </Text>
          )}

          <Pressable
            style={({ pressed }) => [
              styles.button,
              pressed && { opacity: 0.7 }
            ]}
            onPress={onDismiss}
          >
            <Text style={styles.buttonText}>OK</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </SafeModal>
  );
}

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
    padding: Spacing.xxl,
    alignItems: 'center',
    borderWidth: 3,
    borderColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 15,
    minWidth: 280,
    maxWidth: 320,
  },
  emoji: {
    fontSize: 64,
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: Typography.xxxl,
    fontWeight: Typography.extrabold,
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
  message: {
    fontSize: Typography.lg,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: Spacing.md,
    fontWeight: Typography.semibold,
  },
  subMessage: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    fontStyle: 'italic',
    lineHeight: 20,
  },
  button: {
    backgroundColor: Colors.primary,
    borderRadius: 16,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xxl,
    borderWidth: 2,
    borderColor: Colors.primaryLight,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
    minWidth: 180,
  },
  buttonText: {
    fontSize: Typography.lg,
    fontWeight: Typography.extrabold,
    color: Colors.foreground,
    textTransform: 'uppercase',
    letterSpacing: 1,
    textAlign: 'center',
  },
});
