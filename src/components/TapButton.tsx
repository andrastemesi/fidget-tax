import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Spacing, Typography } from '../constants/theme';

interface TapButtonProps {
  onTap: () => void;
  disabled?: boolean;
}

export default function TapButton({ onTap, disabled = false }: TapButtonProps) {
  return (
    <Pressable
      style={[styles.container, disabled && styles.disabled]}
      onPress={onTap}
      disabled={disabled}
    >
      <Text style={styles.text}>TAP ANYWHERE</Text>
      <Text style={styles.subtext}>to start spending money</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  text: {
    fontSize: Typography.xxxl,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  subtext: {
    fontSize: Typography.base,
    color: Colors.textSecondary,
  },
});
