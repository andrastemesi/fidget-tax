import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View } from 'react-native';
import { Colors } from '../src/constants/theme';
import { AuthProvider, useAuth } from '../src/contexts/AuthContext';
import { SkinsProvider } from '../src/contexts/SkinsContext';
import WelcomeScreen from '../src/components/WelcomeScreen';

function RootNavigator() {
  const { user, isLoading, markWelcomeAsSeen } = useAuth();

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
            <StatusBar style="light" backgroundColor={Colors.background} />
            <RootNavigator />
          </SkinsProvider>
        </AuthProvider>
      </View>
    </SafeAreaProvider>
  );
}
