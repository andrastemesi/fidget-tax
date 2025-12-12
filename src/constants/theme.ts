import { moderateScale, moderateVerticalScale, scale } from '../utils/responsive';

export const Colors = {
  // Primary palette - OBNOXIOUS BRAINROT COLORS
  background: '#0A0A0F', // Almost black but not quite
  foreground: '#FFFFFF',

  // Accent colors - HOT PINK + NEON
  primary: '#FF2E97', // Hot pink (main)
  primaryLight: '#FF5EBD',
  primaryDark: '#E0006F',

  secondary: '#00FF88', // Neon green
  secondaryLight: '#5FFFAA',
  secondaryDark: '#00CC66',

  accent: '#FFD700', // Gold for money vibes
  accentOrange: '#FF6B00', // Neon orange
  bureaucraticBlue: '#1E3A5F', // Deep navy for Federal Grant (official government)

  success: '#00FF88', // Neon green
  warning: '#FFD700', // Gold
  error: '#FF2E97', // Hot pink

  // Grays (darker for contrast)
  gray900: '#0F0F14',
  gray800: '#18181D',
  gray700: '#2A2A32',
  gray600: '#3D3D48',
  gray500: '#6B6B7A',
  gray400: '#9494A3',
  gray300: '#B8B8C7',
  gray200: '#D1D1E0',
  gray100: '#E8E8F5',

  // Tap animation colors
  rippleColor: 'rgba(255, 46, 151, 0.4)', // Hot pink ripple

  // UI elements
  cardBackground: '#18181D',
  cardBackgroundHighlight: '#2A2A32',
  surface: '#18181D', // Surface color for modals/cards
  border: '#FF2E97', // Hot pink border
  borderDim: '#3D3D48',

  // Text
  textPrimary: '#FFFFFF',
  textSecondary: '#B8B8C7',
  textMuted: '#6B6B7A',
  textNeon: '#00FF88', // For emphasis
  textGold: '#FFD700', // For money amounts

  // Gradient colors
  gradientStart: '#FF2E97', // Hot pink
  gradientMid: '#FF6B00', // Orange
  gradientEnd: '#FFD700', // Gold
};

export const Spacing = {
  xs: moderateScale(4),
  sm: moderateScale(8),
  md: moderateScale(16),
  lg: moderateScale(24),
  xl: moderateScale(32),
  xxl: moderateScale(48),
};

export const BorderRadius = {
  sm: moderateScale(4),
  md: moderateScale(8),
  lg: moderateScale(12),
  xl: moderateScale(16),
  full: moderateScale(30),
};

export const Typography = {
  // Font sizes - using aggressive scaling (0.85 factor) for better readability on large phones
  xs: moderateScale(12, 0.85),
  sm: moderateScale(14, 0.85),
  base: moderateScale(16, 0.85),
  lg: moderateScale(18, 0.85),
  xl: moderateScale(20, 0.85),
  xxl: moderateScale(24, 0.85),
  xxxl: moderateScale(32, 0.85),
  xxxxl: moderateScale(40, 0.85),
  huge: moderateScale(48, 0.85),

  // Font weights
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
  extrabold: '800' as const,
};

export const Layout = {
  screenPadding: Spacing.lg,
  maxWidth: 600,
};

export const Shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.18,
    shadowRadius: 1.0,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.23,
    shadowRadius: 2.62,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.30,
    shadowRadius: 4.65,
    elevation: 8,
  },
};
