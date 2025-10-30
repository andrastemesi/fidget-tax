import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, AppState } from 'react-native';
import { useEffect, useRef } from 'react';
import { Colors } from '../src/constants/theme';
import { AuthProvider, useAuth } from '../src/contexts/AuthContext';
import { SkinsProvider } from '../src/contexts/SkinsContext';
import { LeaderboardProvider } from '../src/contexts/LeaderboardContext';
import WelcomeScreen from '../src/components/WelcomeScreen';
import { iapService } from '../src/services/iapService';

function RootNavigator() {
  const { user, isLoading, markWelcomeAsSeen } = useAuth();
  const appState = useRef(AppState.currentState);

  // Process pending purchases when user is authenticated
  useEffect(() => {
    if (user?.userId) {
      iapService.processPendingPurchases(user.userId).catch((error) => {
        console.error('Error processing pending purchases:', error);
      });
    }
  }, [user?.userId]);

  // Check pending purchases when app comes to foreground
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      // When app comes to foreground (from background or inactive)
      if (
        appState.current.match(/inactive|background/) &&
        nextAppState === 'active'
      ) {
        console.log('📱 App resumed - checking for pending purchases');
        if (user?.userId) {
          iapService.processPendingPurchases(user.userId).catch((error) => {
            console.error('Error processing pending purchases on resume:', error);
          });
        }
      }
      appState.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, [user?.userId]);

  // Show welcome screen if user exists and hasn't seen it
  if (!isLoading && user && !user.hasSeenWelcome) {
    return <WelcomeScreen onContinue={markWelcomeAsSeen} />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: Colors.background }}>
        <AuthProvider>
          <SkinsProvider>
            <LeaderboardProvider>
              <StatusBar style="light" backgroundColor={Colors.background} />
              <RootNavigator />
            </LeaderboardProvider>
          </SkinsProvider>
        </AuthProvider>
      </View>
    </SafeAreaProvider>
  );
}
