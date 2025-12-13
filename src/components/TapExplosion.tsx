import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { TAP_EMOJI_EFFECTS } from '../constants/chaos';
import { moderateScale } from '../utils/responsive';

const EMOJI_SIZE = moderateScale(32);

interface TapExplosionProps {
  x: number;
  y: number;
  onComplete: () => void;
  emoji?: string; // Optional emoji override
}

export default function TapExplosion({ x, y, onComplete, emoji }: TapExplosionProps) {
  const opacity = useRef(new Animated.Value(1)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0)).current;

  // Pick emoji once on mount - use provided emoji or random from effects
  const [randomEmoji] = useState(() =>
    emoji || TAP_EMOJI_EFFECTS[Math.floor(Math.random() * TAP_EMOJI_EFFECTS.length)]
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
          // Emoji size is responsive, so offset by half the size to center
          left: x - EMOJI_SIZE / 2,
          top: y - EMOJI_SIZE / 2,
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
    fontSize: EMOJI_SIZE,
    // Ensure no extra spacing around emoji
    lineHeight: EMOJI_SIZE,
    width: EMOJI_SIZE,
    height: EMOJI_SIZE,
    textAlign: 'center',
  },
});
