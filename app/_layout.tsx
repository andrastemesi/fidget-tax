import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View } from 'react-native';
import { Colors } from '../src/constants/theme';
import { AuthProvider } from '../src/contexts/AuthContext';
import { SkinsProvider } from '../src/contexts/SkinsContext';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: Colors.background }}>
        <AuthProvider>
          <SkinsProvider>
            <StatusBar style="light" backgroundColor={Colors.background} />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: Colors.background },
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            </Stack>
          </SkinsProvider>
        </AuthProvider>
      </View>
    </SafeAreaProvider>
  );
}
