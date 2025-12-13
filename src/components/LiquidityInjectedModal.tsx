import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Colors, Spacing, Typography } from '../constants/theme';
import GradientText from './GradientText';
import SafeModal from './SafeModal';

interface LiquidityInjectedModalProps {
  visible: boolean;
  onDismiss: () => void;
  tapsAdded: number;
}

export default function LiquidityInjectedModal({ visible, onDismiss, tapsAdded }: LiquidityInjectedModalProps) {
  return (
    <SafeModal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <Pressable style={styles.overlay} onPress={onDismiss}>
        <Pressable style={styles.alertContainer} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.emoji}>🖨️</Text>
          <GradientText style={styles.title}>LIQUIDITY INJECTED</GradientText>
          <Text style={styles.message}>
            The central bank has printed {tapsAdded} new taps just for you (inflation +0.0001%).
          </Text>

          <Pressable
            style={({ pressed }) => [
              styles.button,
              pressed && { opacity: 0.7 }
            ]}
            onPress={onDismiss}
          >
            <Text style={styles.buttonText}>STIMMY</Text>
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
    borderColor: Colors.bureaucraticBlue,
    shadowColor: Colors.bureaucraticBlue,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 15,
    minWidth: 280,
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
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    fontStyle: 'italic',
  },
  button: {
    backgroundColor: Colors.bureaucraticBlue,
    borderRadius: 16,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xxl,
    borderWidth: 2,
    borderColor: Colors.bureaucraticBlue,
    shadowColor: Colors.bureaucraticBlue,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
    minWidth: 180,
  },
  buttonText: {
    fontSize: Typography.lg,
    fontWeight: Typography.extrabold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    textAlign: 'center',
  },
});
