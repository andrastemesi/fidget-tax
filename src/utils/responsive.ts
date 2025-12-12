import { Dimensions, PixelRatio } from 'react-native';

// Get physical screen dimensions to ignore OS-level display scaling
// This neutralizes both Android's "Display size" and iOS's "Display Zoom"
// Using 'screen' gives us the full screen regardless of safe areas or navigation
const screenDimensions = Dimensions.get('screen');

// Use screen dimensions directly - React Native already accounts for device pixel ratio
// in its layout calculations, so we just use the logical dimensions
const width = screenDimensions.width;
const height = screenDimensions.height;

// Guideline sizes are based on standard ~5" screen mobile device
const guidelineBaseWidth = 350;
const guidelineBaseHeight = 680;

/**
 * Horizontal scale - for widths, horizontal margins/paddings
 * Based on device width
 */
export const scale = (size: number) => (width / guidelineBaseWidth) * size;

/**
 * Vertical scale - for heights, vertical margins/paddings
 * Based on device height
 */
export const verticalScale = (size: number) => (height / guidelineBaseHeight) * size;

/**
 * Moderate scale - recommended for most use cases
 * This function provides a moderate scaling that prevents over-scaling on large devices
 *
 * @param size - The size to scale
 * @param factor - The scaling factor (0 = no scaling, 1 = full scaling). Default is 0.5
 *
 * Examples:
 * - moderateScale(10, 0) = always 10 (no scaling)
 * - moderateScale(10, 1) = full scale (same as scale())
 * - moderateScale(10, 0.5) = moderate scale (default, recommended)
 */
export const moderateScale = (size: number, factor: number = 0.5) => {
  const scaled = size + (scale(size) - size) * factor;

  // Cap scaling on tablets at 500px equivalent to prevent excessive sizes
  if (width >= 500) {
    const tabletCapWidth = 500;
    const cappedScaled = size + ((tabletCapWidth / guidelineBaseWidth) * size - size) * factor;
    return Math.min(scaled, cappedScaled);
  }

  return scaled;
};

/**
 * Moderate vertical scale - for vertical dimensions with moderate scaling
 */
export const moderateVerticalScale = (size: number, factor: number = 0.5) => {
  const scaled = size + (verticalScale(size) - size) * factor;

  // Cap scaling on tablets at 500px width equivalent (using width check for consistency)
  if (width >= 500) {
    const tabletCapHeight = 850; // Proportional height for 500px width cap
    const cappedScaled = size + ((tabletCapHeight / guidelineBaseHeight) * size - size) * factor;
    return Math.min(scaled, cappedScaled);
  }

  return scaled;
};

// Screen dimensions
export const screenWidth = width;
export const screenHeight = height;

// Device type helpers
export const isSmallDevice = width < 375;
export const isMediumDevice = width >= 375 && width < 414;
export const isLargeDevice = width >= 414;
export const isTablet = width >= 600; // Tablets start at ~600px width

/**
 * Get a value based on device size
 */
export function responsive<T>(small: T, medium: T, large: T): T {
  if (isSmallDevice) return small;
  if (isMediumDevice) return medium;
  return large;
}
