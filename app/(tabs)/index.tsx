import { View, Text, StyleSheet, Pressable, ActivityIndicator, AppState } from 'react-native';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { globalStyles } from '../../src/constants/styles';
import { Colors, Spacing, Typography } from '../../src/constants/theme';
import { screenWidth, moderateScale, isTablet } from '../../src/utils/responsive';
import { useAuth } from '../../src/contexts/AuthContext';
import { useSkins } from '../../src/contexts/SkinsContext';
import { useTaxEvasion } from '../../src/contexts/TaxEvasionContext';
import GradientText from '../../src/components/GradientText';
import TapExplosion from '../../src/components/TapExplosion';
import RagePopup from '../../src/components/RagePopup';
import EscalationPopup from '../../src/components/EscalationPopup';
import AchievementPopup from '../../src/components/AchievementPopup';
import ShopModal from '../../src/components/ShopModal';
import ErrorToast from '../../src/components/ErrorToast';
import TaxAuditModal from '../../src/components/TaxAuditModal';
import { RAGE_POPUPS, ACHIEVEMENTS, ESCALATION_MESSAGES, COSMETIC_SKINS } from '../../src/constants/chaos';
import { tapSyncService } from '../../src/services/tapSyncService';
import { soundService } from '../../src/services/soundService';

// Tax Audit AsyncStorage helpers
const TAPS_COUNT_AT_LAST_AUDIT_KEY = 'tapsCountAtLastAudit';

// Save tap count when last audit was escaped
const saveTapsCountAtLastAudit = async (count: number) => {
  try {
    await AsyncStorage.setItem(TAPS_COUNT_AT_LAST_AUDIT_KEY, String(count));
  } catch (error) {
    console.error('Error saving tapsCountAtLastAudit:', error);
  }
};

// Load tap count from last audit
const loadTapsCountAtLastAudit = async (): Promise<number> => {
  try {
    const value = await AsyncStorage.getItem(TAPS_COUNT_AT_LAST_AUDIT_KEY);
    return value ? parseInt(value, 10) : 0;
  } catch (error) {
    console.error('Error loading tapsCountAtLastAudit:', error);
    return 0;
  }
};

// Responsive tap circle dimensions (80% of screen width)
// Cap at 600px tablet equivalent (480px) to prevent oversized circles on large tablets
const TAP_CIRCLE_SIZE = isTablet
  ? Math.min(screenWidth * 0.8, 600 * 0.8) // Cap at 600px tablet size
  : screenWidth * 0.8;
const TAP_CIRCLE_RADIUS = TAP_CIRCLE_SIZE / 2;

const SUBHEADER_MESSAGES = [
  "Increase shareholder value tap by tap.",
  "The economy thanks you for your service.",
  "Microtransactions for macrogrowth.",
  "Satisfy your motor impulses.",
  "Fiscal stimulation, one cent at a time.",
];

interface Explosion {
  id: number;
  x: number;
  y: number;
  emoji?: string;
}

export default function HomeScreen() {
  const { user, isLoading, refreshUser } = useAuth();
  const { currentSkin } = useSkins();
  const { isTaxEvading } = useTaxEvasion();
  const [explosions, setExplosions] = useState<Explosion[]>();
  const [ragePopup, setRagePopup] = useState<string | null>(null);
  const [escalationPopup, setEscalationPopup] = useState<string | null>(null);
  const [achievement, setAchievement] = useState<any>(null);
  const [tapCount, setTapCount] = useState(0);
  const [localBalance, setLocalBalance] = useState(user?.currentBalance || 10);
  const [shopModalVisible, setShopModalVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [taxAuditActive, setTaxAuditActive] = useState(false);
  const syncTimerRef = useRef<NodeJS.Timeout | null>(null);
  const balanceRef = useRef(user?.currentBalance || 10);
  const tapCountRef = useRef(0);
  const tapsCountAtLastAuditRef = useRef(0);
  const shownAchievementsRef = useRef<Set<number>>(new Set());
  const shownEscalationsRef = useRef<Set<number>>(new Set());
  const [subheader, setSubheader] = useState(SUBHEADER_MESSAGES[0]);
  const tapCircleRef = useRef<View>(null);
  const [showingContributedInfo, setShowingContributedInfo] = useState(false);
  const [tapIntensity, setTapIntensity] = useState(0); // 0-1 scale for streak effect
  const tapIntensityRef = useRef(0);
  const lastTapTimeRef = useRef(0);
  const recentTapsRef = useRef<number[]>([]);
  const [debounceWarning, setDebounceWarning] = useState(false);

  // Random offsets for juggling intensity dots
  const [dotOffsets, setDotOffsets] = useState<Array<{x: number; y: number}>>(
    Array(78).fill(null).map(() => ({ x: 0, y: 0 }))
  );

  // Update subheader when screen comes into focus, clear errors when leaving
  useFocusEffect(
    useCallback(() => {
      const randomMessage = SUBHEADER_MESSAGES[Math.floor(Math.random() * SUBHEADER_MESSAGES.length)];
      setSubheader(randomMessage);

      // Clear errors when screen loses focus
      return () => {
        setErrorMessage(null);
      };
    }, [])
  );

  // Keep ref in sync with state
  useEffect(() => {
    tapIntensityRef.current = tapIntensity;
  }, [tapIntensity]);

  // Decay tap intensity over time (creates "cooling down" effect)
  useEffect(() => {
    const decayInterval = setInterval(() => {
      setTapIntensity((prev) => {
        const newValue = Math.max(0, prev - 0.05);
        // Only update if there's a meaningful change to reduce re-renders
        return Math.abs(newValue - prev) > 0.001 ? newValue : prev;
      });
    }, 150); // Reduced frequency from 100ms to 150ms for better performance

    return () => clearInterval(decayInterval);
  }, []);

  // Load persisted tapsCountAtLastAudit on mount
  useEffect(() => {
    const loadAuditCounter = async () => {
      const savedCount = await loadTapsCountAtLastAudit();
      tapsCountAtLastAuditRef.current = savedCount;
      console.log('📊 Loaded tapsCountAtLastAudit:', savedCount);
    };
    loadAuditCounter();
  }, []);

  // Juggle intensity dots - runs continuously, checks ref inside
  useEffect(() => {
    const juggleInterval = setInterval(() => {
      // Only update positions if intensity is high enough
      if (tapIntensityRef.current < 0.8) {
        // Reset to base positions when below threshold
        setDotOffsets(Array(78).fill(null).map(() => ({ x: 0, y: 0 })));
        return;
      }

      // Generate new random positions
      setDotOffsets(
        Array(78).fill(null).map(() => {
          // Random movement between 2-6 pixels in any direction
          const angle = Math.random() * Math.PI * 2;
          const distance = 2 + Math.random() * 4; // 2 to 6 pixels
          return {
            x: Math.cos(angle) * distance,
            y: Math.sin(angle) * distance,
          };
        })
      );
    }, 150); // Change positions every 150ms

    return () => clearInterval(juggleInterval);
  }, []); // Empty deps - runs once and continuously

  // Initialize tap sync service and sound service (only on first mount)
  const isInitializedRef = useRef(false);
  useEffect(() => {
    if (isInitializedRef.current) return;

    const initializeServices = async () => {
      await tapSyncService.initialize();
      // Pending taps reset to 0 on app open (in-memory only, no persistence)

      // Initialize sound service
      await soundService.initialize();
      isInitializedRef.current = true;
    };

    initializeServices();

    return () => {
      // Force sync on unmount (fire and forget - best effort)
      if (user && tapSyncService.getPendingTaps() > 0) {
        tapSyncService.forceSyncTaps(user.userId);
      }

      // Cleanup sounds
      soundService.cleanup();
    };
  }, []); // Empty dependency array - only run once on mount

  // Set up periodic sync timer (POLLING MECHANISM)
  useEffect(() => {
    if (!user) return;

    syncTimerRef.current = setInterval(() => {
      const pending = tapSyncService.getPendingTaps();
      if (pending > 0) {
        syncToFirestore();
      }
    }, 30000); // Sync every 30 seconds

    return () => {
      if (syncTimerRef.current) {
        clearInterval(syncTimerRef.current);
      }
    };
  }, [user]);

  // Update local state when user changes (from AuthContext refresh)
  useEffect(() => {
    if (user) {
      // Only update if there are no pending taps (preserve optimistic updates)
      const pendingTaps = tapSyncService.getPendingTaps();
      if (pendingTaps === 0) {
        setTapCount(user.totalTaps);
        tapCountRef.current = user.totalTaps;
        setLocalBalance(user.currentBalance);
        balanceRef.current = user.currentBalance;
      }
    }
  }, [user]);

  // Handle app state changes (background/foreground)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (nextAppState) => {
      if (nextAppState === 'background' && user) {
        // Sync when going to background
        await tapSyncService.forceSyncTaps(user.userId);
      } else if (nextAppState === 'active' && user) {
        // Refresh when coming to foreground (get latest from server)
        // Force server read to ensure accurate balance (not stale cached data)
        await refreshUser(true);
      }
    });

    return () => {
      subscription.remove();
    };
  }, [user]);

  const syncToFirestore = async () => {
    if (!user) return;

    console.log(`📤 [BACKEND REQUEST] [${new Date().toISOString()}] Calling syncTaps Cloud Function`);

    try {
      const result = await tapSyncService.syncTaps(user.userId);

      if (result.success) {
        console.log(`✅ [BACKEND RESPONSE] [${new Date().toISOString()}] syncTaps successful - Server balance: ${result.newBalance}, Total taps: ${result.newTotalTaps}`);

        // Clear any errors on successful sync
        setErrorMessage(null);

        // Only update local state if there are no pending taps (avoid overwriting optimistic updates)
        const pendingTaps = tapSyncService.getPendingTaps();

        if (pendingTaps === 0) {
          console.log(`📊 [UI UPDATE] [${new Date().toISOString()}] No pending taps - applying server state to UI`);
          if (result.newBalance !== undefined) {
            setLocalBalance(result.newBalance);
            balanceRef.current = result.newBalance;
          }
          if (result.newTotalTaps !== undefined) {
            setTapCount(result.newTotalTaps);
            tapCountRef.current = result.newTotalTaps;
          }
          // Refresh full user data
          console.log(`📤 [BACKEND REQUEST] [${new Date().toISOString()}] Fetching fresh user document from Firestore`);
          await refreshUser();
        } else {
          console.log(`⏸️ [UI UPDATE] [${new Date().toISOString()}] Preserving optimistic updates - ${pendingTaps} pending taps still in queue`);
        }
      } else {
        console.warn(`⚠️ [BACKEND RESPONSE] [${new Date().toISOString()}] Sync failed: ${result.error}`);

        // Show error to user
        const errorMsg = result.error?.includes('network') || result.error?.includes('fetch')
          ? 'No internet connection. Your taps will sync when you\'re back online.'
          : 'Failed to sync taps. Check your connection.';
        setErrorMessage(errorMsg);

        // Only rollback if no pending taps
        // Force server read to get accurate balance (not cached stale data)
        if (tapSyncService.getPendingTaps() === 0) {
          await refreshUser(true);
        }
      }
    } catch (error) {
      console.error('Error syncing taps:', error);

      // Show network error to user
      setErrorMessage('No internet connection. Your taps will sync when you\'re back online.');

      // Only rollback if no pending taps
      // Force server read to get accurate balance (not cached stale data)
      if (tapSyncService.getPendingTaps() === 0) {
        await refreshUser(true);
      }
    }
  };

  const handleTap = async (event: any) => {
    try {
      // Block tapping while achievement, escalation popup, or tax audit is showing
      if (achievement || escalationPopup || taxAuditActive) {
        console.log('⏸️ Tapping disabled - milestone/audit message showing');
        return;
      }

      // Rate limiting: 11 taps per second maximum
      const now = Date.now();

      // Remove taps older than 1 second (sliding window)
      recentTapsRef.current = recentTapsRef.current.filter(t => now - t < 1000);

      // Check if rate limit exceeded
      if (recentTapsRef.current.length >= 11) {
        if (!debounceWarning) {
          setDebounceWarning(true);
          setTimeout(() => setDebounceWarning(false), 400);
        }
        return;
      }

      // Add this tap to the sliding window
      recentTapsRef.current.push(now);

      // Get tap coordinates from first touch - use pageX/pageY for absolute position
      const { pageX, pageY } = event.nativeEvent.changedTouches[0];

      console.log('🖱️ Tap detected at page coords:', pageX, pageY);

      // Check if user has balance using ref for most up-to-date value
      // Skip when tax evading (allows infinite tapping without balance)
      if (!isTaxEvading && balanceRef.current <= 0) {
        console.log('❌ No balance left - showing shop modal');
        setShopModalVisible(true);
        return;
      }

      if (!user) {
        console.log('❌ No user found');
        return;
      }

      console.log('✅ Processing tap for user:', user.userId);

      // Haptic feedback - use Rigid for satisfying fidget click when tax evading
      try {
        const feedbackStyle = isTaxEvading
          ? Haptics.ImpactFeedbackStyle.Rigid
          : Haptics.ImpactFeedbackStyle.Medium;
        await Haptics.impactAsync(feedbackStyle);
      } catch (e) {
        console.warn('Haptics not available:', e);
      }

      // Update tap intensity for streak glow effect
      const timeSinceLastTap = now - lastTapTimeRef.current;
      lastTapTimeRef.current = now;

      if (timeSinceLastTap < 400) {
        // Rapid tap - increase intensity
        setTapIntensity((prev) => Math.min(1, prev + 0.10));
      } else {
        // Slow tap - small boost
        setTapIntensity((prev) => Math.min(1, prev + 0.04));
      }

      // OPTIMISTIC UPDATE: Update local counts immediately for responsiveness
      // Skip game mechanics when tax evading (pure fidgeting mode)
      let newTapCount = tapCountRef.current;

      if (!isTaxEvading) {
        // Update tap count - use ref as single source of truth
        tapCountRef.current += 1;
        newTapCount = tapCountRef.current;
        setTapCount(tapCountRef.current);

        // Update balance - use ref as single source of truth
        balanceRef.current -= 1;

        // Safety check: prevent negative balance from race conditions
        if (balanceRef.current < 0) {
          const overTaps = Math.abs(balanceRef.current);
          console.warn(`⚠️ Balance went to ${balanceRef.current} - reverting ${overTaps} tap(s)`);
          balanceRef.current = 0;
          tapCountRef.current -= overTaps; // Revert all over-taps
          setLocalBalance(0);
          setTapCount(tapCountRef.current);
          return; // Stop processing this invalid tap
        }

        setLocalBalance(balanceRef.current);
      }

      // Check for achievements IMMEDIATELY (before async operations)
      // Declare milestone flags outside the block so they're accessible later for audit check
      let isAchievementMilestone = false;
      let isEscalationMilestone = false;
      let hasPlayedSpecialSound = false; // Track if any special event sound was played

      // Skip when tax evading
      if (!isTaxEvading) {
        ACHIEVEMENTS.forEach((ach) => {
          if (newTapCount === ach.threshold && !shownAchievementsRef.current.has(ach.threshold)) {
            setAchievement(ach);
            shownAchievementsRef.current.add(ach.threshold);
            isAchievementMilestone = true;
            // Play achievement sound
            soundService.playAchievement();
            hasPlayedSpecialSound = true;
          }
        });

        // Check for escalation events
        isEscalationMilestone = !!ESCALATION_MESSAGES[newTapCount as keyof typeof ESCALATION_MESSAGES];

        // Random rage popup (9% chance) - but NOT on milestone taps
        if (!isAchievementMilestone && !isEscalationMilestone && Math.random() < 0.09) {
          const randomRage = RAGE_POPUPS[Math.floor(Math.random() * RAGE_POPUPS.length)];
          setRagePopup(randomRage);
          // Play rage popup sound
          soundService.playRage();
          hasPlayedSpecialSound = true;
        }

        // Set escalation popup if needed
        if (isEscalationMilestone && !shownEscalationsRef.current.has(newTapCount)) {
          const msg = ESCALATION_MESSAGES[newTapCount as keyof typeof ESCALATION_MESSAGES];
          setEscalationPopup(`${msg.title}\n${msg.message}`);
          shownEscalationsRef.current.add(newTapCount);
          // Play escalation sound
          soundService.playEscalation();
          hasPlayedSpecialSound = true;
        }
      }

      // Add tap to sync queue (will be sent to backend later via polling or batch)
      // Skip when tax evading
      if (!isTaxEvading) {
        try {
          const pendingBefore = tapSyncService.getPendingTaps();
          console.log(`⏱️ [SYNC QUEUE] [${new Date().toISOString()}] BEFORE addTap - ${pendingBefore} pending taps`);

          await tapSyncService.addTap(user.userId, 1);

          const pendingAfter = tapSyncService.getPendingTaps();
          console.log(`⏱️ [SYNC QUEUE] [${new Date().toISOString()}] AFTER addTap - ${pendingAfter} pending taps`);

          // Log if batch sync likely completed (pending dropped significantly)
          if (pendingBefore >= 10 && pendingAfter < pendingBefore) {
            console.log(`✅ [BATCH SYNC] [${new Date().toISOString()}] Batch sync completed! Pending dropped from ${pendingBefore} to ${pendingAfter}`);
          }

          // If all taps are synced, refresh user data from server
          if (pendingAfter === 0) {
            console.log(`🎯 [SYNC COMPLETE] [${new Date().toISOString()}] All taps synced! Calling refreshUser()`);
            await refreshUser();
          }

          // Log if there are still pending taps (fast tapping scenario)
          if (pendingAfter > 0) {
            console.log(`⏳ [OPTIMISTIC] [${new Date().toISOString()}] Still ${pendingAfter} pending taps - NOT calling refreshUser() to preserve optimistic updates`);
          }
        } catch (error) {
          console.error('❌ Error adding tap to sync queue:', error);
        }
      }

      // Tax Audit Check (1% chance after 50+ taps since last audit, not on milestones)
      if (!isTaxEvading && !isAchievementMilestone && !isEscalationMilestone) {
        const tapsSinceLastAudit = newTapCount - tapsCountAtLastAuditRef.current;

        if (tapsSinceLastAudit >= 50 && Math.random() < 0.01) {
          console.log('🚨 TAX AUDIT TRIGGERED! Taps since last audit:', tapsSinceLastAudit);
          setTaxAuditActive(true);
          soundService.playAudit();
          hasPlayedSpecialSound = true;
          // DON'T save tapsCountAtLastAudit here - only on successful escape
        }
      }

      // Play bubble pop sound only if no special event sound was played
      // In tax evading mode, always play bubble (pure fidgeting)
      // In normal mode, only play bubble if no achievement/rage/escalation/audit sound
      if (isTaxEvading || !hasPlayedSpecialSound) {
        soundService.playBubble();
      }

      // Create explosion animation - measure container position
      if (tapCircleRef.current) {
        tapCircleRef.current.measure((x, y, width, height, pageXOffset, pageYOffset) => {
          const relativeX = pageX - pageXOffset;
          const relativeY = pageY - pageYOffset;

          console.log('📍 Container offset:', pageXOffset, pageYOffset);
          console.log('📍 Relative position:', relativeX, relativeY);

          const explosion: Explosion = {
            id: Date.now() + Math.random(),
            x: relativeX,
            y: relativeY,
            emoji: isTaxEvading ? '🫧' : undefined, // Bubble emoji when tax evading
          };
          setExplosions((prev) => [...(prev || []), explosion]);
        });
      }
    } catch (error) {
      console.error('❌ Error in handleTap:', error);
    }
  };

  const removeExplosion = (id: number) => {
    setExplosions((prev) => prev?.filter((e) => e.id !== id) || []);
  };

  // Calculate dynamic glow based on tap intensity (0-1) - memoized for performance
  const getHeatColor = useCallback((intensity: number): string => {
    if (intensity < 0.3) {
      return '#FF2E97';
    } else if (intensity < 0.6) {
      const t = (intensity - 0.3) / 0.3;
      return `rgb(255, ${Math.floor(46 - 46 * t)}, ${Math.floor(151 - 151 * t)})`;
    } else {
      const t = (intensity - 0.6) / 0.4;
      return `rgb(255, ${Math.floor(255 * t)}, ${Math.floor(255 * t)})`;
    }
  }, []);

  const dynamicGlowStyles = useMemo(() => ({
    borderColor: getHeatColor(tapIntensity),
    borderWidth: 8 + tapIntensity * 4,
    shadowRadius: 20 + tapIntensity * 25,
    shadowOpacity: 0.6 + tapIntensity * 0.4,
    backgroundColor: `rgba(255, 46, 151, ${0.16 + tapIntensity * 0.3})`,
    transform: [{ scale: 1 + tapIntensity * 0.12 }],
  }), [tapIntensity, getHeatColor]);

  // Scale wrapper slightly to push dots/sparkles outward (just enough to avoid border)
  const dynamicWrapperScale = useMemo(() => ({
    transform: [{ scale: 1 + tapIntensity * 0.05 }],
  }), [tapIntensity]);

  const dynamicStarDotStyles = useMemo(() => ({
    opacity: 0.5 + tapIntensity * 0.5,
    transform: [{ scale: 1 + tapIntensity * 1.0 }],
  }), [tapIntensity]);

  const dynamicSparkleStyles = useMemo(() => ({
    opacity: 0.7 + tapIntensity * 0.3,
    transform: [{ scale: 1 + tapIntensity * 0.8 }],
  }), [tapIntensity]);

  const dynamicEmojiStyles = useMemo(() => ({
    transform: [{ scale: 1 + tapIntensity * 0.35 }],
  }), [tapIntensity]);

  // Intensity dots - only visible during rapid tapping (when border is almost white)
  const dynamicIntensityDotsStyles = useMemo(() => {
    // Only activate when intensity > 0.8 (when border is almost white)
    const activationThreshold = 0.8;
    const activeIntensity = Math.max(0, (tapIntensity - activationThreshold) / (1 - activationThreshold));

    return {
      opacity: activeIntensity * 1.0,
      transform: [{ scale: 0.2 + activeIntensity * 1.5 }],
    };
  }, [tapIntensity]);

  if (isLoading) {
    return (
      <View style={globalStyles.centered}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={[globalStyles.body, { marginTop: Spacing.md, color: Colors.textNeon }]}>
          Initializing premium tap infrastructure...
        </Text>
      </View>
    );
  }

  const totalSpent = tapCount * 0.01;
  const freeTapsRemaining = localBalance <= 10 ? localBalance : 0;

  // Get equipped skin emoji (from SkinsContext for immediate updates)
  // When tax evading, show FREE emoji instead of game skin
  const equippedSkinEmoji = isTaxEvading
    ? '🆓'
    : (COSMETIC_SKINS.find(s => s.id === currentSkin)?.emoji || '💼');

  // Dynamic flex distribution for stats when dollar amount gets large
  const contributedFlex = tapCount > 10000 ? 1.12 : 1;
  const usefulTapsFlex = tapCount > 10000 ? 0.88 : 1;

  return (
    <View style={globalStyles.container}>
      {/* Error Toast */}
      <ErrorToast
        message={errorMessage || ''}
        visible={!!errorMessage}
        onDismiss={() => setErrorMessage(null)}
      />

      {/* Shop Modal */}
      <ShopModal
        visible={shopModalVisible}
        onClose={() => setShopModalVisible(false)}
      />

      {/* Tax Audit Modal */}
      <TaxAuditModal
        visible={taxAuditActive}
        onEscape={async () => {
          console.log('✅ Tax audit escaped! Saving current tap count:', tapCountRef.current);
          setTaxAuditActive(false);
          // Save current tap count as the last audit point
          tapsCountAtLastAuditRef.current = tapCountRef.current;
          await saveTapsCountAtLastAudit(tapCountRef.current);
        }}
        requiredShakes={6}
      />

      {/* Rage popup */}
      {ragePopup && (
        <RagePopup
          message={ragePopup}
          onDismiss={() => setRagePopup(null)}
          duration={2000}
        />
      )}

      {/* Escalation popup */}
      {escalationPopup && (
        <EscalationPopup
          message={escalationPopup}
          onDismiss={() => setEscalationPopup(null)}
          duration={6000}
        />
      )}

      {/* Achievement popup */}
      {achievement && (
        <AchievementPopup
          title={achievement.title}
          description={achievement.description}
          emoji={achievement.emoji}
          onDismiss={() => {
            console.log(`🏆 [ACHIEVEMENT] [${new Date().toISOString()}] Achievement dismissed: ${achievement.title}`);
            setAchievement(null);
          }}
        />
      )}

      {/* Fixed top spacing */}
      <View style={styles.fixedTopPadding} />

      {/* Section 1: Title and Subtitle */}
      <View style={styles.titleSection}>
        <GradientText style={styles.appTitle}>
          {isTaxEvading ? 'FIDGET' : 'FIDGET TAX'}
        </GradientText>
        <Text style={styles.subtitle}>
          {isTaxEvading ? 'Just vibes, no receipts.' : subheader}
        </Text>
      </View>

      {/* Flexible spacer 1 (25%) */}
      <View style={styles.flexSpacer1} />

      {/* Section 2: Stats Bar */}
      <View style={styles.statsSection}>
        <View style={styles.statsContainer}>
          <View style={[styles.statItem, { flex: contributedFlex }]}>
            <Pressable
              onPress={() => setShowingContributedInfo(!showingContributedInfo)}
              hitSlop={8}
              style={styles.contributedPressable}
            >
              <Text style={styles.statLabel}>CONTRIBUTED</Text>
              <View style={styles.infoIcon}>
                <Text style={styles.infoIconText}>i</Text>
              </View>
            </Pressable>
            {showingContributedInfo && (
              <View style={styles.infoOverlay}>
                <Text style={styles.infoOverlayText}>Approximate dollar value of taps</Text>
              </View>
            )}
            <GradientText style={styles.statValue}>
              {isTaxEvading ? '███' : `$${totalSpent.toFixed(2)}`}
            </GradientText>
          </View>

          <View style={styles.statDivider} />

          <View style={[styles.statItem, { flex: usefulTapsFlex }]}>
            <Text style={styles.statLabel}>USEFUL TAPS</Text>
            <Text style={styles.statValue}>{isTaxEvading ? '███' : tapCount}</Text>
          </View>
        </View>
      </View>

      {/* Flexible spacer 2 (25%) */}
      <View style={styles.flexSpacer2} />

      {/* Section 3: Balance Text */}
      <View style={styles.balanceSection}>
        <View style={[styles.balanceBadge, debounceWarning && styles.warningBadge]}>
          <Text style={[styles.compactBalanceText, debounceWarning && styles.warningText]}>
            {debounceWarning
              ? '⚠️ PACE YOURSELF, TAXPAYER'
              : isTaxEvading
              ? '∞ UNLIMITED'
              : localBalance === 0
              ? 'No taps - File for aid'
              : `${localBalance} tap${localBalance !== 1 ? 's' : ''} remaining`
            }
          </Text>
        </View>
      </View>

      {/* Flexible spacer 3 (50% - twice as large) */}
      <View style={styles.flexSpacer3} />

      {/* Section 4: Tap Circle */}
      <View style={styles.tapSection}>
        <View style={[styles.circleWrapper, dynamicWrapperScale]}>
          {/* White star dots around circle - EXTREME CAPITALISM EDITION */}
          <View style={[styles.starDot, styles.starDot1, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot2, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot3, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot4, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot5, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot6, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot7, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot8, dynamicStarDotStyles]} />

          {/* MORE DOTS - Because capitalism */}
          <View style={[styles.starDot, styles.starDot9, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot10, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot11, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot12, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot13, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot14, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot15, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot16, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot17, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot18, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot19, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot20, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot21, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot22, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot23, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot24, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot25, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot26, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot27, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot28, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot29, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot30, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot31, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot32, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot33, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot34, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot35, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot36, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot37, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot38, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot39, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot40, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot41, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot42, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot43, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot44, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot45, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot46, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot47, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot48, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot49, dynamicStarDotStyles]} />
          <View style={[styles.starDot, styles.starDot50, dynamicStarDotStyles]} />

          {/* Sparkle decorations */}
          <Text style={[styles.sparkle, styles.sparkle1, dynamicSparkleStyles]}>✨</Text>
          <Text style={[styles.sparkle, styles.sparkle2, dynamicSparkleStyles]}>✨</Text>
          <Text style={[styles.sparkle, styles.sparkle3, dynamicSparkleStyles]}>✨</Text>
          <Text style={[styles.sparkle, styles.sparkle4, dynamicSparkleStyles]}>✨</Text>
          <Text style={[styles.sparkle, styles.sparkle5, dynamicSparkleStyles]}>✨</Text>
          <Text style={[styles.sparkle, styles.sparkle6, dynamicSparkleStyles]}>✨</Text>

          <View style={[styles.tapCircle, dynamicGlowStyles]} onTouchStart={handleTap}>
            <View ref={tapCircleRef} style={styles.tapCircleInner} pointerEvents="box-none">
              {/* Intensity dots - appear inside circle during extreme rapid tapping */}
              {Array.from({ length: 78 }, (_, i) => {
                const dotStyle = styles[`intensityDot${i + 1}` as keyof typeof styles];
                const offset = dotOffsets[i];
                return (
                  <View
                    key={i}
                    style={[
                      styles.intensityDot,
                      dotStyle,
                      dynamicIntensityDotsStyles,
                      {
                        transform: [
                          ...(dynamicIntensityDotsStyles.transform || []),
                          { translateX: offset.x },
                          { translateY: offset.y },
                        ],
                      },
                    ]}
                    pointerEvents="none"
                  />
                );
              })}

              <Text style={styles.tapCirclePrice} pointerEvents="none">
                {isTaxEvading ? 'OFFSHORE' : 'JUST 1¢'}
              </Text>
              <Text style={[styles.tapCircleEmoji, dynamicEmojiStyles]} pointerEvents="none">{equippedSkinEmoji}</Text>
              <Text style={styles.tapCircleText} pointerEvents="none">
                {isTaxEvading ? 'FIDGET' : 'DEPLOY'}
              </Text>

              {/* Explosion animations */}
              {explosions?.map((explosion) => (
                <TapExplosion
                  key={explosion.id}
                  x={explosion.x}
                  y={explosion.y}
                  emoji={explosion.emoji}
                  onComplete={() => removeExplosion(explosion.id)}
                />
              ))}
            </View>
          </View>
        </View>
      </View>

      {/* Fixed bottom spacing */}
      <View style={styles.fixedBottomPadding} />
    </View>
  );
}

const styles = StyleSheet.create({
  // Fixed spacing
  fixedTopPadding: {
    height: Spacing.xxl, // 48px
  },
  fixedBottomPadding: {
    height: Spacing.lg + 4,
  },

  // Flexible spacers (custom distribution: 25%, 25%, 50%)
  flexSpacer1: {
    flex: 0.5,  // 25% of available space
  },
  flexSpacer2: {
    flex: 0.5,  // 25% of available space
  },
  flexSpacer3: {
    flex: 1,    // 50% of available space (twice as large)
  },

  // Section 1: Title and Subtitle
  titleSection: {
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
  },
  appTitle: {
    fontSize: Typography.huge,
    fontWeight: Typography.extrabold,
    textAlign: 'center',
    marginBottom: Spacing.xs, // 4px gap to subtitle
    letterSpacing: moderateScale(3),
    textTransform: 'uppercase',
  },
  subtitle: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
    textAlign: 'center',
    fontStyle: 'italic',
  },

  // Section 2: Stats Bar
  statsSection: {
    paddingHorizontal: Spacing.lg,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderWidth: moderateScale(2),
    borderColor: Colors.primary,
    borderRadius: moderateScale(16),
    padding: Spacing.md,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    position: 'relative',
  },
  infoOverlay: {
    position: 'absolute',
    top: 28,
    left: -8,
    right: -8,
    backgroundColor: Colors.cardBackground,
    borderRadius: 12,
    padding: Spacing.sm,
    zIndex: 20,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  infoOverlayText: {
    fontSize: moderateScale(11, 0.85),
    color: Colors.textMuted,
    fontStyle: 'italic',
    textAlign: 'center',
    lineHeight: moderateScale(14, 0.85),
  },
  statDivider: {
    width: 2,
    backgroundColor: Colors.primary,
    marginHorizontal: Spacing.md,
  },
  contributedPressable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  statLabel: {
    fontSize: Typography.xs,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
    fontWeight: Typography.bold,
    textTransform: 'uppercase',
    letterSpacing: moderateScale(1),
  },
  infoIcon: {
    width: moderateScale(12),
    height: moderateScale(12),
    borderRadius: moderateScale(6),
    borderWidth: moderateScale(1),
    borderColor: Colors.textSecondary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xs,
    opacity: 0.7,
  },
  infoIconText: {
    fontSize: moderateScale(8, 0.85),
    color: Colors.textSecondary,
    fontWeight: Typography.bold,
    fontStyle: 'italic',
  },
  statValue: {
    fontSize: Typography.xxxl,
    fontWeight: Typography.extrabold,
    color: Colors.textNeon,
  },

  // Section 3: Balance Text
  balanceSection: {
    alignItems: 'center',
  },
  balanceBadge: {
    backgroundColor: Colors.cardBackground,
    borderWidth: moderateScale(2),
    borderColor: Colors.borderDim,
    borderRadius: moderateScale(20),
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  compactBalanceText: {
    fontSize: Typography.base,
    color: Colors.textNeon,
    fontWeight: Typography.bold,
    textTransform: 'uppercase',
    letterSpacing: moderateScale(1),
  },
  warningBadge: {
    backgroundColor: 'rgba(255, 50, 50, 0.2)',
    borderColor: '#FF3333',
    shadowColor: '#FF3333',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: moderateScale(6),
    elevation: 6,
  },
  warningText: {
    color: '#FF6666',
  },

  // Section 4: Tap Circle
  tapSection: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleWrapper: {
    position: 'relative',
    width: TAP_CIRCLE_SIZE,
    height: TAP_CIRCLE_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tapCircle: {
    width: TAP_CIRCLE_SIZE,
    height: TAP_CIRCLE_SIZE,
    borderRadius: TAP_CIRCLE_RADIUS,
    backgroundColor: 'rgba(255, 46, 151, 0.16)',
    borderWidth: moderateScale(8),
    borderColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: moderateScale(20),
    elevation: 15,
    padding: moderateScale(2),
  },
  tapCircleInner: {
    width: '100%',
    height: '100%',
    borderRadius: TAP_CIRCLE_RADIUS,
    borderWidth: moderateScale(2),
    borderColor: 'rgba(255, 46, 151, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  starDot: {
    position: 'absolute',
    width: moderateScale(3, 0.8),
    height: moderateScale(3, 0.8),
    borderRadius: moderateScale(1.5, 0.8),
    backgroundColor: '#FFFFFF',
    opacity: 0.8,
  },
  starDot1: { top: 10, left: '50%', marginLeft: -1.5 },
  starDot2: { top: 30, right: 30, width: moderateScale(2, 0.8), height: moderateScale(2, 0.8) },
  starDot3: { top: '50%', right: 10, marginTop: -1.5 },
  starDot4: { bottom: 30, right: 30, width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  starDot5: { bottom: 10, left: '50%', marginLeft: -1.5 },
  starDot6: { bottom: 30, left: 30, width: moderateScale(2, 0.8), height: moderateScale(2, 0.8) },
  starDot7: { top: '50%', left: 10, marginTop: -1.5 },
  starDot8: { top: 30, left: 30, width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  // EXTREME CAPITALISM DOTS - Left & Right
  starDot9: { top: 15, left: 40, opacity: 0.6, width: moderateScale(2, 0.8), height: moderateScale(2, 0.8) },
  starDot10: { top: 20, right: 50, opacity: 0.9, width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  starDot11: { top: 45, right: 20, opacity: 0.5, width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  starDot12: { top: 60, right: 15, opacity: 0.7, width: moderateScale(2, 0.8), height: moderateScale(2, 0.8) },
  starDot13: { top: 80, right: 25, opacity: 0.4, width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  starDot14: { top: '35%', right: 5, opacity: 0.8, width: moderateScale(2, 0.8), height: moderateScale(2, 0.8) },
  starDot15: { top: '65%', right: 8, opacity: 0.6, width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  starDot16: { bottom: 80, right: 20, opacity: 0.9, width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  starDot17: { bottom: 60, right: 35, opacity: 0.5, width: moderateScale(2, 0.8), height: moderateScale(2, 0.8) },
  starDot18: { bottom: 45, right: 12, opacity: 0.7, width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  starDot19: { bottom: 20, right: 55, opacity: 0.8, width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  starDot20: { bottom: 15, left: 60, opacity: 0.6, width: moderateScale(2, 0.8), height: moderateScale(2, 0.8) },
  starDot21: { bottom: 20, left: 50, opacity: 0.9, width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  starDot22: { bottom: 45, left: 15, opacity: 0.5, width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  starDot23: { bottom: 60, left: 20, opacity: 0.7, width: moderateScale(2, 0.8), height: moderateScale(2, 0.8) },
  starDot24: { bottom: 80, left: 25, opacity: 0.4, width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  starDot25: { top: '65%', left: 5, opacity: 0.8, width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  starDot26: { top: '35%', left: 8, opacity: 0.6, width: moderateScale(2, 0.8), height: moderateScale(2, 0.8) },
  starDot27: { top: 80, left: 20, opacity: 0.9, width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  starDot28: { top: 60, left: 12, opacity: 0.5, width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  starDot29: { top: 45, left: 25, opacity: 0.7, width: moderateScale(2, 0.8), height: moderateScale(2, 0.8) },
  starDot30: { top: 20, left: 55, opacity: 0.8, width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  // EXTRA DOTS - Top & Bottom
  starDot31: { top: 2, left: '35%', opacity: 0.6, width: moderateScale(2, 0.8), height: moderateScale(2, 0.8) },
  starDot32: { top: 5, left: '45%', opacity: 0.9, width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  starDot33: { top: 3, left: '55%', opacity: 0.5, width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  starDot34: { top: 6, left: '65%', opacity: 0.7, width: moderateScale(2, 0.8), height: moderateScale(2, 0.8) },
  starDot35: { top: 4, left: '70%', opacity: 0.4, width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  starDot36: { top: 7, left: '60%', opacity: 0.8, width: moderateScale(2, 0.8), height: moderateScale(2, 0.8) },
  starDot37: { top: 2, left: '40%', opacity: 0.6, width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  starDot38: { top: 8, left: '50%', opacity: 0.9, width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  starDot39: { top: 5, left: '30%', opacity: 0.5, width: moderateScale(2, 0.8), height: moderateScale(2, 0.8) },
  starDot40: { top: 6, left: '75%', opacity: 0.7, width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  starDot41: { bottom: 2, left: '35%', opacity: 0.6, width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  starDot42: { bottom: 5, left: '45%', opacity: 0.9, width: moderateScale(2, 0.8), height: moderateScale(2, 0.8) },
  starDot43: { bottom: 3, left: '55%', opacity: 0.5, width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  starDot44: { bottom: 6, left: '65%', opacity: 0.7, width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  starDot45: { bottom: 4, left: '70%', opacity: 0.4, width: moderateScale(2, 0.8), height: moderateScale(2, 0.8) },
  starDot46: { bottom: 7, left: '40%', opacity: 0.8, width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  starDot47: { bottom: 2, left: '60%', opacity: 0.6, width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  starDot48: { bottom: 8, left: '50%', opacity: 0.9, width: moderateScale(2, 0.8), height: moderateScale(2, 0.8) },
  starDot49: { bottom: 5, left: '30%', opacity: 0.5, width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  starDot50: { bottom: 6, left: '75%', opacity: 0.7, width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  tapCirclePrice: {
    fontSize: Typography.base,
    fontWeight: Typography.extrabold,
    color: Colors.primary,
    textTransform: 'uppercase',
    letterSpacing: moderateScale(2),
    marginBottom: Spacing.sm,
  },
  tapCircleEmoji: {
    fontSize: moderateScale(64, 0.85),
    marginBottom: Spacing.sm,
  },
  tapCircleText: {
    fontSize: Typography.xxxxl,
    fontWeight: Typography.extrabold,
    color: Colors.primary,
    textTransform: 'uppercase',
    letterSpacing: moderateScale(2),
    marginTop: Spacing.sm,
  },
  sparkle: {
    position: 'absolute',
    fontSize: moderateScale(24, 0.8),
  },
  sparkle1: {
    top: moderateScale(-10),
    left: moderateScale(60),
  },
  sparkle2: {
    top: moderateScale(-10),
    right: moderateScale(60),
  },
  sparkle3: {
    left: moderateScale(-25),
    top: '40%',
  },
  sparkle4: {
    right: moderateScale(-25),
    top: '40%',
  },
  sparkle5: {
    bottom: moderateScale(-10),
    left: moderateScale(60),
  },
  sparkle6: {
    bottom: moderateScale(-10),
    right: moderateScale(60),
  },
  // Intensity dots - scattered across tap circle, only visible during extreme tapping
  intensityDot: {
    position: 'absolute',
    width: moderateScale(4, 0.8),
    height: moderateScale(4, 0.8),
    borderRadius: moderateScale(2, 0.8),
    backgroundColor: '#FFFFFF',
  },
  intensityDot1: { top: '15%', left: '20%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot2: { top: '25%', left: '35%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot3: { top: '18%', left: '50%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot4: { top: '22%', left: '65%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot5: { top: '12%', left: '80%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot6: { top: '35%', left: '15%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot7: { top: '40%', left: '28%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot8: { top: '38%', left: '45%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot9: { top: '42%', left: '60%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot10: { top: '35%', left: '75%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot11: { top: '55%', left: '18%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot12: { top: '52%', left: '32%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot13: { top: '58%', left: '48%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot14: { top: '54%', left: '63%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot15: { top: '56%', left: '78%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot16: { top: '68%', left: '22%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot17: { top: '72%', left: '38%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot18: { top: '70%', left: '52%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot19: { top: '75%', left: '68%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot20: { top: '82%', left: '25%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot21: { top: '85%', left: '42%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot22: { top: '80%', left: '58%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot23: { top: '10%', left: '12%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot24: { top: '28%', left: '8%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot25: { top: '45%', left: '10%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot26: { top: '62%', left: '12%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot27: { top: '78%', left: '15%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot28: { top: '15%', left: '78%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot29: { top: '30%', left: '85%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot30: { top: '48%', left: '88%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot31: { top: '65%', left: '82%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot32: { top: '20%', left: '42%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot33: { top: '32%', left: '55%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot34: { top: '48%', left: '25%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot35: { top: '62%', left: '45%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot36: { top: '78%', left: '35%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot37: { top: '15%', left: '72%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot38: { top: '42%', left: '72%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot39: { top: '58%', left: '35%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot40: { top: '72%', left: '50%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot41: { top: '12%', left: '38%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot42: { top: '25%', left: '58%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot43: { top: '38%', left: '20%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot44: { top: '50%', left: '70%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot45: { top: '65%', left: '28%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot46: { top: '78%', left: '62%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot47: { top: '85%', left: '72%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot48: { top: '32%', left: '42%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot49: { top: '45%', left: '52%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot50: { top: '68%', left: '55%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  // Additional 20 dots for denser effect
  intensityDot51: { top: '8%', left: '25%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot52: { top: '18%', left: '60%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot53: { top: '28%', left: '48%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot54: { top: '35%', left: '65%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot55: { top: '48%', left: '15%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot56: { top: '52%', left: '55%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot57: { top: '60%', left: '38%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot58: { top: '70%', left: '45%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot59: { top: '80%', left: '30%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot60: { top: '88%', left: '65%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot61: { top: '12%', left: '75%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot62: { top: '22%', left: '28%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot63: { top: '38%', left: '52%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot64: { top: '45%', left: '78%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot65: { top: '55%', left: '22%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot66: { top: '65%', left: '70%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot67: { top: '75%', left: '55%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot68: { top: '82%', left: '18%', width: moderateScale(5, 0.8), height: moderateScale(5, 0.8) },
  intensityDot69: { top: '25%', left: '85%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot70: { top: '50%', left: '32%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot71: { top: '17%', left: '33%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot72: { top: '40%', left: '50%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot73: { top: '63%', left: '40%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot74: { top: '30%', left: '70%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot75: { top: '73%', left: '60%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot76: { top: '50%', left: '60%', width: moderateScale(4, 0.8), height: moderateScale(4, 0.8) },
  intensityDot77: { top: '27%', left: '22%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
  intensityDot78: { top: '60%', left: '25%', width: moderateScale(3, 0.8), height: moderateScale(3, 0.8) },
});
