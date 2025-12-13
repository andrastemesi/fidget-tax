import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, ActivityIndicator, Text } from 'react-native';
import { useEffect, useState, useRef } from 'react';
import { Colors } from '../src/constants/theme';
import { AuthProvider, useAuth } from '../src/contexts/AuthContext';
import { SkinsProvider } from '../src/contexts/SkinsContext';
import { LeaderboardProvider } from '../src/contexts/LeaderboardContext';
import { IAPProvider } from '../src/contexts/IAPContext';
import { TaxEvasionProvider } from '../src/contexts/TaxEvasionContext';
import { SoundProvider } from '../src/contexts/SoundContext';
import WelcomeScreen from '../src/components/WelcomeScreen';
import PurchaseCompleteAlert from '../src/components/PurchaseCompleteAlert';
import PendingPurchaseAlert from '../src/components/PendingPurchaseAlert';
import AppCheckStatus from '../src/components/AppCheckStatus';
import { purchaseEvents } from '../src/services/iapService';
import { initializeAppCheck } from '../src/config/firebase';

// Disable OS-level font scaling to prevent layout breaks
if (Text.defaultProps == null) {
  Text.defaultProps = {};
}
Text.defaultProps.allowFontScaling = false;

function RootNavigator() {
  const { user, isLoading, markWelcomeAsSeen, refreshUser } = useAuth();
  const [showPurchaseComplete, setShowPurchaseComplete] = useState(false);
  const [showPurchasePending, setShowPurchasePending] = useState(false);
  const lastAlertTime = useRef<number>(0);

  // Listen for purchase events
  useEffect(() => {
    const handlePurchaseComplete = () => {
      const now = Date.now();
      const timeSinceLastAlert = now - lastAlertTime.current;

      // Debounce: ignore if alert was shown in the last 5 seconds
      if (timeSinceLastAlert < 5000) {
        console.log('📱 Purchase complete event received but suppressed (duplicate within 5s)');
        return;
      }

      console.log('📱 Purchase complete event received');
      lastAlertTime.current = now;
      // Show purchase complete modal (balance already refreshed by callback)
      setShowPurchaseComplete(true);
    };

    const handlePurchasePending = () => {
      console.log('📱 Purchase pending event received');
      // Show pending purchase alert
      setShowPurchasePending(true);
    };

    purchaseEvents.on('purchaseCompleted', handlePurchaseComplete);
    purchaseEvents.on('purchasePending', handlePurchasePending);

    return () => {
      purchaseEvents.off('purchaseCompleted', handlePurchaseComplete);
      purchaseEvents.off('purchasePending', handlePurchasePending);
    };
  }, []);

  // Show welcome screen if user exists and hasn't seen it
  if (!isLoading && user && !user.hasSeenWelcome) {
    return <WelcomeScreen onContinue={markWelcomeAsSeen} />;
  }

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>

      {/* Global Purchase Complete Alert */}
      <PurchaseCompleteAlert
        visible={showPurchaseComplete}
        onDismiss={() => setShowPurchaseComplete(false)}
      />

      {/* Global Pending Purchase Alert */}
      <PendingPurchaseAlert
        visible={showPurchasePending}
        onDismiss={() => setShowPurchasePending(false)}
      />

      {/* App Check Status Indicator (only shows in __DEV__ mode) */}
      <AppCheckStatus />
    </>
  );
}

export default function RootLayout() {
  const [appCheckInitialized, setAppCheckInitialized] = useState(false);

  // Initialize App Check before rendering the app
  useEffect(() => {
    const init = async () => {
      try {
        await initializeAppCheck();
      } catch (error) {
        console.error('Failed to initialize App Check:', error);
        // Continue anyway - don't block the app
      } finally {
        setAppCheckInitialized(true);
      }
    };

    init();
  }, []);

  // Show loading screen while App Check initializes
  if (!appCheckInitialized) {
    return (
      <SafeAreaProvider>
        <View style={{ flex: 1, backgroundColor: Colors.background, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#fff" />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: Colors.background }}>
        <AuthProvider>
          <IAPProvider>
            <SkinsProvider>
              <LeaderboardProvider>
                <TaxEvasionProvider>
                  <SoundProvider>
                    <StatusBar style="light" backgroundColor={Colors.background} />
                    <RootNavigator />
                  </SoundProvider>
                </TaxEvasionProvider>
              </LeaderboardProvider>
            </SkinsProvider>
          </IAPProvider>
        </AuthProvider>
      </View>
    </SafeAreaProvider>
  );
}
