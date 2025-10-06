import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Alert } from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '../constants/theme';
import { COSMETIC_SKINS } from '../constants/chaos';
import { useSkins } from '../contexts/SkinsContext';

interface SkinSelectorProps {
  totalTaps: number;
}

export default function SkinSelector({ totalTaps }: SkinSelectorProps) {
  const { currentSkin, unlockedSkins, setCurrentSkin, unlockSkin, canUnlockSkin } = useSkins();

  // Sort skins by price in ascending order
  const sortedSkins = [...COSMETIC_SKINS].sort((a, b) => a.price - b.price);

  const handleSkinPress = (skinId: string) => {
    const skin = COSMETIC_SKINS.find(s => s.id === skinId);
    if (!skin) return;

    if (unlockedSkins.has(skinId)) {
      // Already unlocked, just equip it
      setCurrentSkin(skinId);
    } else if (canUnlockSkin(skinId, totalTaps)) {
      // Can unlock with taps
      Alert.alert(
        `Unlock ${skin.name}?`,
        `Cost: ${skin.price.toLocaleString()} total taps\n\n${skin.description}`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Unlock',
            onPress: () => {
              unlockSkin(skinId);
              setCurrentSkin(skinId);
            },
          },
        ]
      );
    } else {
      // Cannot unlock yet
      const remaining = skin.price - totalTaps;
      Alert.alert(
        'Locked',
        `Need ${remaining.toLocaleString()} more taps to unlock`,
        [{ text: 'OK' }]
      );
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>TAP SKINS</Text>
      <Text style={styles.subtitle}>unlock with total taps (not real money)</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.skinsScroll}
      >
        {sortedSkins.map((skin) => {
          const isUnlocked = unlockedSkins.has(skin.id);
          const isCurrent = currentSkin === skin.id;
          const canUnlock = canUnlockSkin(skin.id, totalTaps);

          return (
            <Pressable
              key={skin.id}
              style={[
                styles.skinCard,
                isCurrent && styles.currentSkin,
                !isUnlocked && !canUnlock && styles.lockedSkin,
              ]}
              onPress={() => handleSkinPress(skin.id)}
            >
              <Text style={styles.skinEmoji}>{skin.emoji}</Text>
              <Text style={styles.skinName}>{skin.name}</Text>
              <Text style={styles.skinDescription}>{skin.description}</Text>

              {!isUnlocked && (
                <View style={styles.priceBadge}>
                  <Text style={styles.priceText}>
                    {skin.price === 0 ? 'FREE' : `${skin.price.toLocaleString()} taps`}
                  </Text>
                </View>
              )}

              {isCurrent && (
                <View style={styles.equippedBadge}>
                  <Text style={styles.equippedText}>EQUIPPED</Text>
                </View>
              )}

              {isUnlocked && !isCurrent && (
                <View style={styles.unlockedBadge}>
                  <Text style={styles.unlockedText}>TAP TO EQUIP</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: Typography.base,
    fontWeight: Typography.extrabold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    fontStyle: 'italic',
    marginBottom: Spacing.md,
  },
  skinsScroll: {
    paddingRight: Spacing.lg,
  },
  skinCard: {
    width: 140,
    backgroundColor: Colors.cardBackground,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginRight: Spacing.md,
    borderWidth: 2,
    borderColor: Colors.borderDim,
    alignItems: 'center',
  },
  currentSkin: {
    borderColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 8,
  },
  lockedSkin: {
    opacity: 0.5,
  },
  skinEmoji: {
    fontSize: 48,
    marginBottom: Spacing.sm,
  },
  skinName: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },
  skinDescription: {
    fontSize: Typography.xs,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  priceBadge: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs / 2,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.xs,
  },
  priceText: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    color: Colors.foreground,
  },
  equippedBadge: {
    backgroundColor: Colors.secondary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs / 2,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.xs,
  },
  equippedText: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    color: Colors.background,
  },
  unlockedBadge: {
    backgroundColor: Colors.cardBackgroundHighlight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs / 2,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.xs,
  },
  unlockedText: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    color: Colors.textSecondary,
  },
});
