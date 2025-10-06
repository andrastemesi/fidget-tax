import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View, Pressable } from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '../constants/theme';
import GradientText from './GradientText';
import { shareAchievement } from '../utils/shareStats';

interface AchievementPopupProps {
  title: string;
  description: string;
  emoji: string;
  onDismiss: () => void;
}

export default function AchievementPopup({
  title,
  description,
  emoji,
  onDismiss,
}: AchievementPopupProps) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-100)).current;

  const handleShare = () => {
    shareAchievement(title, description, emoji);
  };

  useEffect(() => {
    // Animate in
    Animated.parallel([
      Animated.spring(opacity, {
        toValue: 1,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();

    // Dismiss after 5 seconds (increased to allow time to share)
    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: -100,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start(onDismiss);
    }, 5000);

    return () => clearTimeout(timer);
  }, []);

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      <View style={styles.achievement}>
        <Text style={styles.badge}>🏆 ACHIEVEMENT UNLOCKED</Text>
        <Text style={styles.emoji}>{emoji}</Text>
        <GradientText style={styles.title}>{title}</GradientText>
        <Text style={styles.description}>{description}</Text>

        <Pressable style={styles.shareButton} onPress={handleShare}>
          <Text style={styles.shareText}>📱 SHARE</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 80,
    left: Spacing.lg,
    right: Spacing.lg,
    zIndex: 1000,
  },
  achievement: {
    backgroundColor: Colors.cardBackground,
    padding: Spacing.xl,
    borderRadius: BorderRadius.lg,
    borderWidth: 3,
    borderColor: Colors.accent,
    alignItems: 'center',
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 15,
  },
  badge: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: Spacing.sm,
  },
  emoji: {
    fontSize: 48,
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: Typography.xl,
    fontWeight: Typography.extrabold,
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },
  description: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  shareButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.md,
    borderWidth: 2,
    borderColor: Colors.primaryLight,
  },
  shareText: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.foreground,
    textAlign: 'center',
  },
});
