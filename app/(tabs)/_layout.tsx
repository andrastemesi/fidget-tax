import { Tabs, useRouter, useSegments } from 'expo-router';
import { View } from 'react-native';
import BottomNavigation, {
  TapIconOutlined,
  TapIconFilled,
  LeaderboardIconOutlined,
  LeaderboardIconFilled,
  ProfileIconOutlined,
  ProfileIconFilled,
} from '../../src/components/BottomNavigation';

export default function TabsLayout() {
  const router = useRouter();
  const segments = useSegments();

  // Determine active route from segments
  const activeRoute = segments[segments.length - 1] || 'index';

  const navigationButtons = [
    {
      name: 'Tap',
      onPress: () => router.push('/(tabs)'),
      isActive: activeRoute === 'index' || activeRoute === '(tabs)',
      icon: {
        outlined: TapIconOutlined,
        filled: TapIconFilled,
      },
    },
    {
      name: 'Leaderboard',
      onPress: () => router.push('/(tabs)/leaderboard'),
      isActive: activeRoute === 'leaderboard',
      icon: {
        outlined: LeaderboardIconOutlined,
        filled: LeaderboardIconFilled,
      },
    },
    {
      name: 'Profile',
      onPress: () => router.push('/(tabs)/profile'),
      isActive: activeRoute === 'profile',
      icon: {
        outlined: ProfileIconOutlined,
        filled: ProfileIconFilled,
      },
    },
  ];

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            display: 'none', // Hide default tab bar
          },
        }}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="leaderboard" />
        <Tabs.Screen name="shop" options={{ href: null }} />
        <Tabs.Screen name="profile" />
      </Tabs>
      <BottomNavigation buttons={navigationButtons} />
    </View>
  );
}
