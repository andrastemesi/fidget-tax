import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View } from 'react-native';
import { useEffect, useState } from 'react';
import { Colors } from '../src/constants/theme';
import { AuthProvider, useAuth } from '../src/contexts/AuthContext';
import { SkinsProvider } from '../src/contexts/SkinsContext';
import { LeaderboardProvider } from '../src/contexts/LeaderboardContext';
import { IAPProvider } from '../src/contexts/IAPContext';
import WelcomeScreen from '../src/components/WelcomeScreen';
import PurchaseCompleteAlert from '../src/components/PurchaseCompleteAlert';
import PendingPurchaseAlert from '../src/components/PendingPurchaseAlert';
import { purchaseEvents } from '../src/services/iapService';

function RootNavigator() {
  const { user, isLoading, markWelcomeAsSeen, refreshUser } = useAuth();
  const [showPurchaseComplete, setShowPurchaseComplete] = useState(false);
  const [showPurchasePending, setShowPurchasePending] = useState(false);

  // Listen for purchase events
  useEffect(() => {
    const handlePurchaseComplete = async () => {
      console.log('📱 Purchase complete event received');
      // Refresh user data to get updated balance
      await refreshUser();
      // Show purchase complete modal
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
  }, [refreshUser]);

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
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: Colors.background }}>
        <AuthProvider>
          <IAPProvider>
            <SkinsProvider>
              <LeaderboardProvider>
                <StatusBar style="light" backgroundColor={Colors.background} />
                <RootNavigator />
              </LeaderboardProvider>
            </SkinsProvider>
          </IAPProvider>
        </AuthProvider>
      </View>
    </SafeAreaProvider>
  );
}
