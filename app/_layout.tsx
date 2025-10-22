import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View } from 'react-native';
import { useEffect } from 'react';
import { Colors } from '../src/constants/theme';
import { AuthProvider, useAuth } from '../src/contexts/AuthContext';
import { SkinsProvider } from '../src/contexts/SkinsContext';
import { LeaderboardProvider } from '../src/contexts/LeaderboardContext';
import WelcomeScreen from '../src/components/WelcomeScreen';
import { iapService } from '../src/services/iapService';

function RootNavigator() {
  const { user, isLoading, markWelcomeAsSeen } = useAuth();

  // Process pending purchases when user is authenticated
  useEffect(() => {
    if (user?.userId) {
      iapService.processPendingPurchases(user.userId).catch((error) => {
        console.error('Error processing pending purchases:', error);
      });
    }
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
