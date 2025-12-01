import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';
import functions from '@react-native-firebase/functions';
import appCheck, { ReactNativeFirebaseAppCheckProvider } from '@react-native-firebase/app-check';

// Firebase is automatically initialized via google-services.json and GoogleService-Info.plist
// No need for explicit initializeApp() with React Native Firebase

// Configure and initialize App Check
let appCheckInitialized = false;

export const initializeAppCheck = async (): Promise<void> => {
  if (appCheckInitialized) {
    console.log('App Check already initialized');
    return;
  }

  try {
    // Create custom App Check provider
    const rnfbProvider = new ReactNativeFirebaseAppCheckProvider();

    // Configure provider for both platforms
    // Production builds use Play Integrity (Android) and App Attest (iOS) automatically
    rnfbProvider.configure({
      android: {
        provider: __DEV__ ? 'debug' : 'playIntegrity',
      },
      apple: {
        provider: __DEV__ ? 'debug' : 'appAttestWithDeviceCheckFallback',
      },
    });

    // Initialize App Check
    await appCheck().initializeAppCheck({
      provider: rnfbProvider,
      isTokenAutoRefreshEnabled: true,
    });

    // CRITICAL: Wait for first token to be ready before proceeding
    // This ensures authentication requests include App Check token
    try {
      const { token } = await appCheck().getToken(true);
      if (token && token.length > 0) {
        console.log('✅ App Check initialized with token ready');
        appCheckInitialized = true;
      } else {
        console.warn('⚠️ App Check initialized but no token received');
        appCheckInitialized = true;
      }
    } catch (error) {
      console.error('❌ App Check token generation failed:', error);
      if (__DEV__) {
        console.log('💡 For development builds, configure debug tokens in Firebase Console');
      }
      // Still mark as initialized to not block the app
      appCheckInitialized = true;
    }
  } catch (error) {
    console.error('❌ Failed to initialize App Check:', error);
    // Don't throw - allow app to continue even if App Check fails
    // This prevents blocking the app in development
  }
};

// Export Firebase service instances
// Note: auth(), firestore(), and functions() are functions that return the service
export { auth, firestore, functions };

// For backward compatibility with existing code, export initialized instances
// These match the old 'auth', 'db', and 'functions' exports
export const authInstance = auth();
export const db = firestore();
export const functionsInstance = functions();
