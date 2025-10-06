import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { TAP_EMOJI_EFFECTS } from '../constants/chaos';

interface TapExplosionProps {
  x: number;
  y: number;
  onComplete: () => void;
}

export default function TapExplosion({ x, y, onComplete }: TapExplosionProps) {
  const opacity = useRef(new Animated.Value(1)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0)).current;

  // Pick emoji once on mount - use useState to ensure it never changes
  const [randomEmoji] = useState(() =>
    TAP_EMOJI_EFFECTS[Math.floor(Math.random() * TAP_EMOJI_EFFECTS.length)]
  );

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: -100,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(scale, {
          toValue: 1.5,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => {
      onComplete();
    });
  }, []);

  return (
    <Animated.View
      style={[
        styles.explosion,
        {
          // Center the emoji on the tap point
          // Emoji size is 32px, so offset by 16px to center
          left: x - 16,
          top: y - 16,
          opacity,
          transform: [{ translateY }, { scale }],
        },
      ]}
    >
      <Text style={styles.emoji}>{randomEmoji}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  explosion: {
    position: 'absolute',
    // Make container exactly fit the emoji to avoid offset issues
    justifyContent: 'center',
    alignItems: 'center',
  },
  emoji: {
    fontSize: 32,
    // Ensure no extra spacing around emoji
    lineHeight: 32,
    width: 32,
    height: 32,
    textAlign: 'center',
  },
});
