import React from 'react';
import { Modal, View, Text, StyleSheet, Pressable } from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '../constants/theme';
import GradientText from './GradientText';

interface PendingPurchaseAlertProps {
  visible: boolean;
  onDismiss: () => void;
}

export default function PendingPurchaseAlert({ visible, onDismiss }: PendingPurchaseAlertProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <View style={styles.overlay}>
        <View style={styles.alertContainer}>
          <Text style={styles.emoji}>⏳</Text>
          <GradientText style={styles.title}>Processing Payment</GradientText>
          <Text style={styles.message}>Your purchase is being processed. You'll be notified when it completes. Feel free to close the app.</Text>

          <Pressable style={styles.button} onPress={onDismiss}>
            <Text style={styles.buttonText}>OK</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  alertContainer: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    maxWidth: 400,
    width: '100%',
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  emoji: {
    fontSize: 64,
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold as any,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  message: {
    fontSize: Typography.base,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
    lineHeight: 24,
  },
  button: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.lg,
    minWidth: 120,
  },
  buttonText: {
    color: Colors.textPrimary,
    fontSize: Typography.base,
    fontWeight: Typography.bold as any,
    textAlign: 'center',
  },
});
