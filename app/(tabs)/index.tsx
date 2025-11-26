import { View, Text, StyleSheet, Pressable, ActivityIndicator, AppState } from 'react-native';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { globalStyles } from '../../src/constants/styles';
import { Colors, Spacing, Typography } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { useSkins } from '../../src/contexts/SkinsContext';
import GradientText from '../../src/components/GradientText';
import TapExplosion from '../../src/components/TapExplosion';
import RagePopup from '../../src/components/RagePopup';
import EscalationPopup from '../../src/components/EscalationPopup';
import AchievementPopup from '../../src/components/AchievementPopup';
import ShopModal from '../../src/components/ShopModal';
import ErrorToast from '../../src/components/ErrorToast';
import { RAGE_POPUPS, ACHIEVEMENTS, ESCALATION_MESSAGES, COSMETIC_SKINS } from '../../src/constants/chaos';
import { tapSyncService } from '../../src/services/tapSyncService';
import { soundService } from '../../src/services/soundService';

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
}

export default function HomeScreen() {
  const { user, isLoading, refreshUser } = useAuth();
  const { currentSkin } = useSkins();
  const [explosions, setExplosions] = useState<Explosion[]>();
  const [ragePopup, setRagePopup] = useState<string | null>(null);
  const [escalationPopup, setEscalationPopup] = useState<string | null>(null);
  const [achievement, setAchievement] = useState<any>(null);
  const [tapCount, setTapCount] = useState(0);
  const [localBalance, setLocalBalance] = useState(user?.currentBalance || 10);
  const [shopModalVisible, setShopModalVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const syncTimerRef = useRef<NodeJS.Timeout | null>(null);
  const balanceRef = useRef(user?.currentBalance || 10);
  const tapCountRef = useRef(0);
  const shownAchievementsRef = useRef<Set<number>>(new Set());
  const shownEscalationsRef = useRef<Set<number>>(new Set());
  const [subheader, setSubheader] = useState(SUBHEADER_MESSAGES[0]);
  const tapCircleRef = useRef<View>(null);
  const [showingContributedInfo, setShowingContributedInfo] = useState(false);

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

  // Initialize tap sync service and sound service (only on first mount)
  const isInitializedRef = useRef(false);
  useEffect(() => {
    if (isInitializedRef.current) return;

    const initializeServices = async () => {
      await tapSyncService.initialize();
      // Pending taps reset to 0 on app open (in-memory only, no persistence)
      console.log('🎯 Tap sync service initialized');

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

    console.log(`🔄 [POLLING] [${new Date().toISOString()}] Starting 30-second sync timer for pending taps`);

    syncTimerRef.current = setInterval(() => {
      const pending = tapSyncService.getPendingTaps();
      if (pending > 0) {
        console.log(`⏰ [POLLING] [${new Date().toISOString()}] 30-second timer triggered - syncing ${pending} pending taps`);
        syncToFirestore();
      }
    }, 30000); // Sync every 30 seconds

    return () => {
      if (syncTimerRef.current) {
        console.log(`🛑 [POLLING] [${new Date().toISOString()}] Stopping sync timer`);
        clearInterval(syncTimerRef.current);
      }
    };
  }, [user]);

  // Update local state when user changes (from AuthContext refresh)
  useEffect(() => {
    if (user) {
      console.log(`📥 [BACKEND RESPONSE] [${new Date().toISOString()}] User data refreshed from AuthContext - Balance: ${user.currentBalance}, Taps: ${user.totalTaps}`);
      console.log(`📥 [STATE CHANGE] Current local tap count: ${tapCountRef.current} → Server tap count: ${user.totalTaps}`);

      // Only update if there are no pending taps (preserve optimistic updates)
      const pendingTaps = tapSyncService.getPendingTaps();
      if (pendingTaps === 0) {
        setTapCount(user.totalTaps);
        tapCountRef.current = user.totalTaps;
        setLocalBalance(user.currentBalance);
        balanceRef.current = user.currentBalance;
        console.log(`✅ [SYNC] Applied server values - Taps: ${user.totalTaps}, Balance: ${user.currentBalance}`);
      } else {
        console.log(`⏭️ [OPTIMISTIC] Preserving local state - Taps: ${tapCountRef.current} (server: ${user.totalTaps}), Balance: ${balanceRef.current} (server: ${user.currentBalance}), Pending: ${pendingTaps}`);
      }
    }
  }, [user]);

  // Log visible tap count whenever it changes
  const prevTapCountRef = useRef(tapCount);
  useEffect(() => {
    if (tapCount !== prevTapCountRef.current && tapCount > 0) {
      console.log('👁️ Visible tap count:', tapCount);
      prevTapCountRef.current = tapCount;
    }
  }, [tapCount]);

  // Handle app state changes (background/foreground)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (nextAppState) => {
      if (nextAppState === 'background' && user) {
        // Sync when going to background
        console.log(`🌙 [APP STATE] [${new Date().toISOString()}] Going to background - forcing sync of pending taps`);
        const result = await tapSyncService.forceSyncTaps(user.userId);
        if (result.success && result.newBalance !== undefined) {
          console.log(`✅ [BACKEND RESPONSE] [${new Date().toISOString()}] Background sync successful. Balance: ${result.newBalance}`);
        }
      } else if (nextAppState === 'active' && user) {
        // Refresh when coming to foreground (get latest from server)
        // Force server read to ensure accurate balance (not stale cached data)
        console.log(`☀️ [APP STATE] [${new Date().toISOString()}] Coming to foreground - refreshing user data from server`);
        console.log(`📤 [BACKEND REQUEST] [${new Date().toISOString()}] Fetching fresh user document from Firestore`);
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
      // Block tapping while achievement or escalation popup is showing
      if (achievement || escalationPopup) {
        console.log('⏸️ Tapping disabled - milestone message showing');
        return;
      }

      // Get tap coordinates - use pageX/pageY for absolute position
      const { pageX, pageY } = event.nativeEvent;

      console.log('🖱️ Tap detected at page coords:', pageX, pageY);

      // Check if user has balance using ref for most up-to-date value
      if (balanceRef.current <= 0) {
        console.log('❌ No balance left - showing shop modal');
        setShopModalVisible(true);
        return;
      }

      if (!user) {
        console.log('❌ No user found');
        return;
      }

      console.log('✅ Processing tap for user:', user.userId);

      // Haptic feedback
      try {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch (e) {
        console.warn('Haptics not available:', e);
      }

      // OPTIMISTIC UPDATE: Update local counts immediately for responsiveness
      console.log(`⚡ [OPTIMISTIC UPDATE] [${new Date().toISOString()}] Updating UI immediately before server sync`);

      // Update tap count - use ref as single source of truth
      tapCountRef.current += 1;
      const newTapCount = tapCountRef.current;
      setTapCount(tapCountRef.current);

      // Update balance - use ref as single source of truth
      balanceRef.current -= 1;
      setLocalBalance(balanceRef.current);
      console.log(`📊 [OPTIMISTIC UPDATE] [${new Date().toISOString()}] Local state updated - Tap count: ${newTapCount}, Balance: ${balanceRef.current}`);

      // Check for achievements IMMEDIATELY (before async operations)
      let isAchievementMilestone = false;
      ACHIEVEMENTS.forEach((ach) => {
        if (newTapCount === ach.threshold && !shownAchievementsRef.current.has(ach.threshold)) {
          console.log(`🏆 [ACHIEVEMENT] [${new Date().toISOString()}] Achievement triggered at tap ${newTapCount}: ${ach.title}`);
          console.log(`🏆 [ACHIEVEMENT] Previous tap count was: ${tapCount}, New tap count: ${newTapCount}`);
          setAchievement(ach);
          shownAchievementsRef.current.add(ach.threshold);
          isAchievementMilestone = true;
          // Play achievement sound
          soundService.playAchievement();
        }
      });

      // Check for escalation events
      const isEscalationMilestone = !!ESCALATION_MESSAGES[newTapCount as keyof typeof ESCALATION_MESSAGES];

      // Random rage popup (10% chance) - but NOT on milestone taps
      if (!isAchievementMilestone && !isEscalationMilestone && Math.random() < 0.1) {
        const randomRage = RAGE_POPUPS[Math.floor(Math.random() * RAGE_POPUPS.length)];
        setRagePopup(randomRage);
        // Play rage popup sound
        soundService.playRage();
      }

      // Set escalation popup if needed
      if (isEscalationMilestone && !shownEscalationsRef.current.has(newTapCount)) {
        const msg = ESCALATION_MESSAGES[newTapCount as keyof typeof ESCALATION_MESSAGES];
        setEscalationPopup(`${msg.title}\n${msg.message}`);
        shownEscalationsRef.current.add(newTapCount);
        // Play escalation sound
        soundService.playEscalation();
      }

      // Add tap to sync queue (will be sent to backend later via polling or batch)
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
  const equippedSkinEmoji = COSMETIC_SKINS.find(s => s.id === currentSkin)?.emoji || '💼';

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
          duration={5000}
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

      {/* Header Stats */}
      <View style={styles.header}>
        <GradientText style={styles.appTitle}>
          FIDGET TAX
        </GradientText>
        <Text style={styles.subtitle}>{subheader}</Text>

        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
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
              ${totalSpent.toFixed(2)}
            </GradientText>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.statItem}>
            <Text style={styles.statLabel}>USEFUL TAPS</Text>
            <Text style={styles.statValue}>{tapCount}</Text>
          </View>
        </View>
      </View>

      {/* Circular Tap Zone with explosions */}
      <View style={styles.tapContainer}>
        {/* Compact balance display */}
        <View style={styles.compactBalance}>
          <View style={styles.balanceBadge}>
            <Text style={styles.compactBalanceText}>
              {localBalance} tap{localBalance !== 1 ? 's' : ''} remaining
            </Text>
          </View>
        </View>

        <View style={styles.circleWrapper}>
          {/* White star dots around circle - EXTREME CAPITALISM EDITION */}
          <View style={[styles.starDot, styles.starDot1]} />
          <View style={[styles.starDot, styles.starDot2]} />
          <View style={[styles.starDot, styles.starDot3]} />
          <View style={[styles.starDot, styles.starDot4]} />
          <View style={[styles.starDot, styles.starDot5]} />
          <View style={[styles.starDot, styles.starDot6]} />
          <View style={[styles.starDot, styles.starDot7]} />
          <View style={[styles.starDot, styles.starDot8]} />

          {/* MORE DOTS - Because capitalism */}
          <View style={[styles.starDot, styles.starDot9]} />
          <View style={[styles.starDot, styles.starDot10]} />
          <View style={[styles.starDot, styles.starDot11]} />
          <View style={[styles.starDot, styles.starDot12]} />
          <View style={[styles.starDot, styles.starDot13]} />
          <View style={[styles.starDot, styles.starDot14]} />
          <View style={[styles.starDot, styles.starDot15]} />
          <View style={[styles.starDot, styles.starDot16]} />
          <View style={[styles.starDot, styles.starDot17]} />
          <View style={[styles.starDot, styles.starDot18]} />
          <View style={[styles.starDot, styles.starDot19]} />
          <View style={[styles.starDot, styles.starDot20]} />
          <View style={[styles.starDot, styles.starDot21]} />
          <View style={[styles.starDot, styles.starDot22]} />
          <View style={[styles.starDot, styles.starDot23]} />
          <View style={[styles.starDot, styles.starDot24]} />
          <View style={[styles.starDot, styles.starDot25]} />
          <View style={[styles.starDot, styles.starDot26]} />
          <View style={[styles.starDot, styles.starDot27]} />
          <View style={[styles.starDot, styles.starDot28]} />
          <View style={[styles.starDot, styles.starDot29]} />
          <View style={[styles.starDot, styles.starDot30]} />
          <View style={[styles.starDot, styles.starDot31]} />
          <View style={[styles.starDot, styles.starDot32]} />
          <View style={[styles.starDot, styles.starDot33]} />
          <View style={[styles.starDot, styles.starDot34]} />
          <View style={[styles.starDot, styles.starDot35]} />
          <View style={[styles.starDot, styles.starDot36]} />
          <View style={[styles.starDot, styles.starDot37]} />
          <View style={[styles.starDot, styles.starDot38]} />
          <View style={[styles.starDot, styles.starDot39]} />
          <View style={[styles.starDot, styles.starDot40]} />
          <View style={[styles.starDot, styles.starDot41]} />
          <View style={[styles.starDot, styles.starDot42]} />
          <View style={[styles.starDot, styles.starDot43]} />
          <View style={[styles.starDot, styles.starDot44]} />
          <View style={[styles.starDot, styles.starDot45]} />
          <View style={[styles.starDot, styles.starDot46]} />
          <View style={[styles.starDot, styles.starDot47]} />
          <View style={[styles.starDot, styles.starDot48]} />
          <View style={[styles.starDot, styles.starDot49]} />
          <View style={[styles.starDot, styles.starDot50]} />

          {/* Sparkle decorations */}
          <Text style={[styles.sparkle, styles.sparkle1]}>✨</Text>
          <Text style={[styles.sparkle, styles.sparkle2]}>✨</Text>
          <Text style={[styles.sparkle, styles.sparkle3]}>✨</Text>
          <Text style={[styles.sparkle, styles.sparkle4]}>✨</Text>
          <Text style={[styles.sparkle, styles.sparkle5]}>✨</Text>
          <Text style={[styles.sparkle, styles.sparkle6]}>✨</Text>

          <Pressable style={styles.tapCircle} onPress={handleTap}>
            <View ref={tapCircleRef} style={styles.tapCircleInner} pointerEvents="box-none">
              <Text style={styles.tapCirclePrice} pointerEvents="none">JUST 1¢</Text>
              <Text style={styles.tapCircleEmoji} pointerEvents="none">{equippedSkinEmoji}</Text>
              <Text style={styles.tapCircleText} pointerEvents="none">DEPLOY</Text>

              {/* Explosion animations */}
              {explosions?.map((explosion) => (
                <TapExplosion
                  key={explosion.id}
                  x={explosion.x}
                  y={explosion.y}
                  onComplete={() => removeExplosion(explosion.id)}
                />
              ))}
            </View>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    padding: Spacing.lg,
    paddingTop: Spacing.xxl,
  },
  appTitle: {
    fontSize: Typography.huge,
    fontWeight: Typography.extrabold,
    textAlign: 'center',
    marginBottom: Spacing.xs,
    letterSpacing: 3,
    textTransform: 'uppercase',
  },
  subtitle: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    fontStyle: 'italic',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.xs,
    borderWidth: 2,
    borderColor: Colors.primary,
    borderRadius: 16,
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
    fontSize: 11,
    color: Colors.textMuted,
    fontStyle: 'italic',
    textAlign: 'center',
    lineHeight: 14,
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
    letterSpacing: 1,
  },
  infoIcon: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.textSecondary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xs,
    opacity: 0.7,
  },
  infoIconText: {
    fontSize: 8,
    color: Colors.textSecondary,
    fontWeight: Typography.bold,
    fontStyle: 'italic',
  },
  statValue: {
    fontSize: Typography.xxxl,
    fontWeight: Typography.extrabold,
    color: Colors.textNeon,
  },
  tapContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: Spacing.md,
  },
  compactBalance: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  balanceBadge: {
    backgroundColor: Colors.cardBackground,
    borderWidth: 2,
    borderColor: Colors.borderDim,
    borderRadius: 20,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  compactBalanceText: {
    fontSize: Typography.base,
    color: Colors.textNeon,
    fontWeight: Typography.bold,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  circleWrapper: {
    position: 'relative',
    width: 300,
    height: 300,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tapCircle: {
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(255, 46, 151, 0.16)',
    borderWidth: 8,
    borderColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 15,
    padding: 2,
  },
  tapCircleInner: {
    width: '100%',
    height: '100%',
    borderRadius: 140,
    borderWidth: 2,
    borderColor: 'rgba(255, 46, 151, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  starDot: {
    position: 'absolute',
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#FFFFFF',
    opacity: 0.8,
  },
  starDot1: { top: 10, left: '50%', marginLeft: -1.5 },
  starDot2: { top: 30, right: 30, width: 2, height: 2 },
  starDot3: { top: '50%', right: 10, marginTop: -1.5 },
  starDot4: { bottom: 30, right: 30, width: 4, height: 4 },
  starDot5: { bottom: 10, left: '50%', marginLeft: -1.5 },
  starDot6: { bottom: 30, left: 30, width: 2, height: 2 },
  starDot7: { top: '50%', left: 10, marginTop: -1.5 },
  starDot8: { top: 30, left: 30, width: 4, height: 4 },
  // EXTREME CAPITALISM DOTS - Left & Right
  starDot9: { top: 15, left: 40, opacity: 0.6, width: 2, height: 2 },
  starDot10: { top: 20, right: 50, opacity: 0.9, width: 3, height: 3 },
  starDot11: { top: 45, right: 20, opacity: 0.5, width: 4, height: 4 },
  starDot12: { top: 60, right: 15, opacity: 0.7, width: 2, height: 2 },
  starDot13: { top: 80, right: 25, opacity: 0.4, width: 3, height: 3 },
  starDot14: { top: '35%', right: 5, opacity: 0.8, width: 2, height: 2 },
  starDot15: { top: '65%', right: 8, opacity: 0.6, width: 4, height: 4 },
  starDot16: { bottom: 80, right: 20, opacity: 0.9, width: 3, height: 3 },
  starDot17: { bottom: 60, right: 35, opacity: 0.5, width: 2, height: 2 },
  starDot18: { bottom: 45, right: 12, opacity: 0.7, width: 4, height: 4 },
  starDot19: { bottom: 20, right: 55, opacity: 0.8, width: 3, height: 3 },
  starDot20: { bottom: 15, left: 60, opacity: 0.6, width: 2, height: 2 },
  starDot21: { bottom: 20, left: 50, opacity: 0.9, width: 4, height: 4 },
  starDot22: { bottom: 45, left: 15, opacity: 0.5, width: 3, height: 3 },
  starDot23: { bottom: 60, left: 20, opacity: 0.7, width: 2, height: 2 },
  starDot24: { bottom: 80, left: 25, opacity: 0.4, width: 4, height: 4 },
  starDot25: { top: '65%', left: 5, opacity: 0.8, width: 3, height: 3 },
  starDot26: { top: '35%', left: 8, opacity: 0.6, width: 2, height: 2 },
  starDot27: { top: 80, left: 20, opacity: 0.9, width: 4, height: 4 },
  starDot28: { top: 60, left: 12, opacity: 0.5, width: 3, height: 3 },
  starDot29: { top: 45, left: 25, opacity: 0.7, width: 2, height: 2 },
  starDot30: { top: 20, left: 55, opacity: 0.8, width: 4, height: 4 },
  // EXTRA DOTS - Top & Bottom
  starDot31: { top: 2, left: '35%', opacity: 0.6, width: 2, height: 2 },
  starDot32: { top: 5, left: '45%', opacity: 0.9, width: 3, height: 3 },
  starDot33: { top: 3, left: '55%', opacity: 0.5, width: 4, height: 4 },
  starDot34: { top: 6, left: '65%', opacity: 0.7, width: 2, height: 2 },
  starDot35: { top: 4, left: '70%', opacity: 0.4, width: 3, height: 3 },
  starDot36: { top: 7, left: '60%', opacity: 0.8, width: 2, height: 2 },
  starDot37: { top: 2, left: '40%', opacity: 0.6, width: 4, height: 4 },
  starDot38: { top: 8, left: '50%', opacity: 0.9, width: 3, height: 3 },
  starDot39: { top: 5, left: '30%', opacity: 0.5, width: 2, height: 2 },
  starDot40: { top: 6, left: '75%', opacity: 0.7, width: 4, height: 4 },
  starDot41: { bottom: 2, left: '35%', opacity: 0.6, width: 3, height: 3 },
  starDot42: { bottom: 5, left: '45%', opacity: 0.9, width: 2, height: 2 },
  starDot43: { bottom: 3, left: '55%', opacity: 0.5, width: 4, height: 4 },
  starDot44: { bottom: 6, left: '65%', opacity: 0.7, width: 3, height: 3 },
  starDot45: { bottom: 4, left: '70%', opacity: 0.4, width: 2, height: 2 },
  starDot46: { bottom: 7, left: '40%', opacity: 0.8, width: 4, height: 4 },
  starDot47: { bottom: 2, left: '60%', opacity: 0.6, width: 3, height: 3 },
  starDot48: { bottom: 8, left: '50%', opacity: 0.9, width: 2, height: 2 },
  starDot49: { bottom: 5, left: '30%', opacity: 0.5, width: 4, height: 4 },
  starDot50: { bottom: 6, left: '75%', opacity: 0.7, width: 3, height: 3 },
  tapCirclePrice: {
    fontSize: Typography.md,
    fontWeight: Typography.extrabold,
    color: Colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginBottom: Spacing.sm,
  },
  tapCircleEmoji: {
    fontSize: 64,
    marginBottom: Spacing.sm,
  },
  tapCircleText: {
    fontSize: Typography.xxxxl,
    fontWeight: Typography.extrabold,
    color: Colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginTop: Spacing.sm,
  },
  sparkle: {
    position: 'absolute',
    fontSize: 24,
  },
  sparkle1: {
    top: -10,
    left: 60,
  },
  sparkle2: {
    top: -10,
    right: 60,
  },
  sparkle3: {
    left: -10,
    top: '40%',
  },
  sparkle4: {
    right: -10,
    top: '40%',
  },
  sparkle5: {
    bottom: -10,
    left: 60,
  },
  sparkle6: {
    bottom: -10,
    right: 60,
  },
});
