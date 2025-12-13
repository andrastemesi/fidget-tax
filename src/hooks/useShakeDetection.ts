import { useCallback, useEffect, useRef, useState } from 'react';
import { Accelerometer } from 'expo-sensors';

interface UseShakeDetectionReturn {
  shakeCount: number;
  resetShakeCount: () => void;
  isShaking: boolean;
  isAvailable: boolean;
}

interface UseShakeDetectionOptions {
  threshold?: number;
  cooldownMs?: number;
  updateInterval?: number;
}

export function useShakeDetection(
  options: UseShakeDetectionOptions = {}
): UseShakeDetectionReturn {
  const {
    threshold = 1.5,
    cooldownMs = 300,
    updateInterval = 100,
  } = options;

  const [shakeCount, setShakeCount] = useState(0);
  const [isShaking, setIsShaking] = useState(false);
  const [isAvailable, setIsAvailable] = useState(true);
  const lastShakeTimeRef = useRef(0);
  const lastAccelRef = useRef({ x: 0, y: 0, z: 0 });

  useEffect(() => {
    let subscription: ReturnType<typeof Accelerometer.addListener> | null = null;

    const startListening = async () => {
      try {
        // Check if accelerometer is available
        const available = await Accelerometer.isAvailableAsync();

        if (!available) {
          setIsAvailable(false);
          return;
        }

        setIsAvailable(true);

        // Set update interval
        Accelerometer.setUpdateInterval(updateInterval);

        // Subscribe to accelerometer updates
        subscription = Accelerometer.addListener((accelerometerData) => {
          const { x, y, z } = accelerometerData;

          // Calculate change in acceleration (delta) from last reading
          const deltaX = Math.abs(x - lastAccelRef.current.x);
          const deltaY = Math.abs(y - lastAccelRef.current.y);
          const deltaZ = Math.abs(z - lastAccelRef.current.z);

          // Sum of deltas represents motion intensity
          const totalDelta = deltaX + deltaY + deltaZ;

          // Update last reading
          lastAccelRef.current = { x, y, z };

          // Detect shake when motion exceeds threshold
          if (totalDelta > threshold) {
            const now = Date.now();
            const timeSinceLastShake = now - lastShakeTimeRef.current;

            // Only count shake if cooldown has passed
            if (timeSinceLastShake > cooldownMs) {
              lastShakeTimeRef.current = now;
              setShakeCount((prev) => {
                return prev + 1;
              });
              setIsShaking(true);

              // Reset isShaking after a brief moment
              setTimeout(() => setIsShaking(false), 100);
            }
          }
        });
      } catch (error) {
        setIsAvailable(false);
      }
    };

    startListening();

    // Cleanup on unmount
    return () => {
      if (subscription) {
        subscription.remove();
      }
    };
  }, [threshold, cooldownMs, updateInterval]);

  const resetShakeCount = useCallback(() => {
    setShakeCount(0);
    setIsShaking(false);
    lastShakeTimeRef.current = 0;
    lastAccelRef.current = { x: 0, y: 0, z: 0 };
  }, []);

  return {
    shakeCount,
    resetShakeCount,
    isShaking,
    isAvailable,
  };
}
