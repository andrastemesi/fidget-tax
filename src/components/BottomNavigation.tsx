import React from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Dimensions,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Circle } from 'react-native-svg';

interface NavigationButton {
  name: string;
  onPress: () => void;
  isActive: boolean;
  icon: {
    outlined: React.ComponentType<{ color: string }>;
    filled: React.ComponentType<{ color: string }>;
  };
}

interface BottomNavigationProps {
  buttons: NavigationButton[];
}

export default function BottomNavigation({ buttons }: BottomNavigationProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom + 16 }]}>
      <BlurView intensity={100} tint="dark" style={styles.blurContainer}>
        <View style={styles.innerContainer}>
          {buttons.map((button, index) => (
            <NavigationButton key={button.name} button={button} />
          ))}
        </View>
      </BlurView>
    </View>
  );
}

function NavigationButton({ button }: { button: NavigationButton }) {
  const { isActive, onPress, icon } = button;
  const IconComponent = isActive ? icon.filled : icon.outlined;

  if (isActive) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.8}>
        <LinearGradient
          colors={['#ec4899', '#8b5cf6']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.activeButton}
        >
          <IconComponent color="#ffffff" />
        </LinearGradient>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={styles.inactiveButton}
    >
      <IconComponent color="#9ca3af" />
    </TouchableOpacity>
  );
}

// Icon Components
// Tilted plane with finger touch - 3D tap effect
export function TapIconOutlined({ color }: { color: string }) {
  return (
    <Svg width="32" height="32" viewBox="0 0 24 24" fill="none">
      {/* Tilted plane (parallelogram) - appears 3D, much bigger */}
      <Path
        d="M2 19L5 14L22 14L19 19Z"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Stick finger touching the plane - wider */}
      <Path
        d="M12 4L12 14"
        stroke={color}
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Fingertip */}
      <Circle cx="12" cy="4" r="2" fill={color} />
      {/* Touch point indicator */}
      <Circle cx="12" cy="14" r="1.5" stroke={color} strokeWidth="1.8" />
    </Svg>
  );
}

export function TapIconFilled({ color }: { color: string }) {
  return (
    <Svg width="36" height="36" viewBox="0 0 24 24" fill="none">
      {/* Tilted plane - fully filled for active state, much bigger */}
      <Path
        d="M2 19L5 14L22 14L19 19Z"
        fill={color}
      />
      {/* Stick finger - wider */}
      <Path
        d="M12 4L12 14"
        stroke={color}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {/* Fingertip - filled */}
      <Circle cx="12" cy="4" r="2.5" fill={color} />
      {/* Touch point - filled and glowing */}
      <Circle cx="12" cy="14" r="2.5" fill={color} />
      <Circle cx="12" cy="14" r="1.2" fill="white" opacity="0.8" />
    </Svg>
  );
}

// Trophy icon for leaderboard
export function LeaderboardIconOutlined({ color }: { color: string }) {
  return (
    <Svg width="32" height="32" viewBox="0 0 24 24" fill="none">
      {/* Trophy outline */}
      <Path
        d="M17 9.5H19.5C20.0523 9.5 20.5 9.05228 20.5 8.5V6.5C20.5 4.84315 19.1569 3.5 17.5 3.5H6.5C4.84315 3.5 3.5 4.84315 3.5 6.5V8.5C3.5 9.05228 3.94772 9.5 4.5 9.5H7M17 9.5C17 10.8807 14.7614 12 12 12C9.23858 12 7 10.8807 7 9.5M17 9.5V6.5H7V9.5M12 12V20.5M9.5 20.5H14.5"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Star */}
      <Path
        d="M12 8.31305L12.5878 9.5L14.0757 9.5L12.9217 8.59395L13.5 7.31305L12.2891 7.90605L12 6.5L11.7109 7.90605L10.5 7.31305L11.0783 8.59395L9.92429 9.5H11.4122L12 8.31305Z"
        fill={color}
      />
    </Svg>
  );
}

export function LeaderboardIconFilled({ color }: { color: string }) {
  return (
    <Svg width="36" height="36" viewBox="0 0 24 24" fill="none">
      {/* Trophy cup - filled accent */}
      <Path
        d="M7 6.5h10v3c0 1.8807-2.2386 3-5 3s-5-1.1193-5-3v-3z"
        fill={color}
      />
      {/* Trophy outline */}
      <Path
        d="M17 9.5H19.5C20.0523 9.5 20.5 9.05228 20.5 8.5V6.5C20.5 4.84315 19.1569 3.5 17.5 3.5H6.5C4.84315 3.5 3.5 4.84315 3.5 6.5V8.5C3.5 9.05228 3.94772 9.5 4.5 9.5H7M17 9.5C17 10.8807 14.7614 12 12 12C9.23858 12 7 10.8807 7 9.5M17 9.5V6.5H7V9.5M12 12V20.5M9.5 20.5H14.5"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Star - white for active state */}
      <Path
        d="M12 8.31305L12.5878 9.5L14.0757 9.5L12.9217 8.59395L13.5 7.31305L12.2891 7.90605L12 6.5L11.7109 7.90605L10.5 7.31305L11.0783 8.59395L9.92429 9.5H11.4122L12 8.31305Z"
        fill="white"
      />
    </Svg>
  );
}

export function ProfileIconOutlined({ color }: { color: string }) {
  return (
    <Svg width="32" height="32" viewBox="0 0 24 24" fill="none">
      {/* Suit lapels */}
      <Path
        d="M5 10L8 7C8 7 10 6 12 6C14 6 16 7 16 7L19 10"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Suit jacket body */}
      <Path
        d="M5 10V20C5 20.5523 5.44772 21 6 21H9"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M19 10V20C19 20.5523 18.5523 21 18 21H15"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Tie */}
      <Path
        d="M12 6V10L10.5 14L12 21L13.5 14L12 10V6Z"
        stroke={color}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Collar */}
      <Path
        d="M9 7L10 9"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <Path
        d="M15 7L14 9"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function ProfileIconFilled({ color }: { color: string }) {
  return (
    <Svg width="36" height="36" viewBox="0 0 24 24" fill="none">
      {/* Suit lapels - outlined */}
      <Path
        d="M5 10L8 7C8 7 10 6 12 6C14 6 16 7 16 7L19 10"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Suit jacket body - outlined */}
      <Path
        d="M5 10V20C5 20.5523 5.44772 21 6 21H9"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M19 10V20C19 20.5523 18.5523 21 18 21H15"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Tie - filled for accent */}
      <Path
        d="M12 6V10L10.5 14L12 21L13.5 14L12 10V6Z"
        fill={color}
      />
      {/* Collar */}
      <Path
        d="M9 7L10 9"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <Path
        d="M15 7L14 9"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  blurContainer: {
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    overflow: 'hidden',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    width: '100%',
    maxWidth: 500,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.1,
        shadowRadius: 15,
      },
      android: {
        elevation: 10,
      },
    }),
  },
  innerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 24,
    paddingVertical: 8,
    gap: 32,
  },
  activeButton: {
    padding: 12,
    borderRadius: 9999,
    ...Platform.select({
      ios: {
        shadowColor: '#8b5cf6',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.5,
        shadowRadius: 20,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  inactiveButton: {
    padding: 8,
    borderRadius: 9999,
  },
});
