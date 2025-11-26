import fetch from 'node-fetch';
import * as functions from 'firebase-functions';
import { GoogleAuth } from 'google-auth-library';
import { SignedDataVerifier, Environment } from '@apple/app-store-server-library';

/**
 * Receipt validation for iOS and Android in-app purchases
 *
 * Setup instructions:
 * 1. iOS: Uses Apple's App Store Server Library with StoreKit 2
 * 2. Android: Enable Google Play Developer API and create a service account with necessary permissions
 */

// Get config from Firebase Functions config
const config = functions.config();
const ANDROID_SERVICE_ACCOUNT = config.android?.service_account || null;

// iOS configuration
const IOS_BUNDLE_ID = 'com.fidgettax.app'; // Your app's bundle ID
const IOS_APP_APPLE_ID = undefined; // Only needed for production environment

interface GoogleReceiptResponse {
  purchaseTimeMillis: string;
  purchaseState: number;
  consumptionState: number;
  orderId: string;
  productId: string;
}

/**
 * Load Apple Root CA certificates at runtime
 * Cached in memory for the lifetime of the Cloud Function instance
 */
let cachedAppleRootCAs: Buffer[] | null = null;

export async function loadAppleRootCertificates(): Promise<Buffer[]> {
  if (cachedAppleRootCAs) {
    console.log('✅ Using cached Apple root certificates');
    return cachedAppleRootCAs;
  }

  console.log('📥 Loading Apple root certificates...');

  const certUrls = [
    'https://www.apple.com/appleca/AppleIncRootCertificate.cer',
    'https://www.apple.com/certificateauthority/AppleComputerRootCertificate.cer',
    'https://www.apple.com/certificateauthority/AppleRootCA-G2.cer',
    'https://www.apple.com/certificateauthority/AppleRootCA-G3.cer',
  ];

  try {
    const responses = await Promise.all(
      certUrls.map(url => fetch(url))
    );

    cachedAppleRootCAs = await Promise.all(
      responses.map(async (response) => {
        if (!response.ok) {
          throw new Error(`Failed to fetch certificate: ${response.statusText}`);
        }
        return Buffer.from(await response.arrayBuffer());
      })
    );

    console.log(`✅ Loaded ${cachedAppleRootCAs.length} Apple root certificates`);
    return cachedAppleRootCAs;
  } catch (error) {
    console.error('❌ Failed to load Apple root certificates:', error);
    throw new Error('Failed to load Apple root certificates');
  }
}

/**
 * Validate iOS StoreKit 2 JWS token using Apple's official library
 * Tries both SANDBOX and PRODUCTION environments automatically
 */
async function validateJWSToken(
  jwsToken: string,
  productId: string
): Promise<{
  valid: boolean;
  transactionId?: string;
  originalTransactionId?: string;
  error?: string;
}> {
  // Load Apple root certificates (cached after first load)
  const appleRootCAs = await loadAppleRootCertificates();
  const enableOnlineChecks = true;

  // Try PRODUCTION first (App Store), then fallback to SANDBOX (TestFlight)
  const environments = [
    { env: Environment.PRODUCTION, name: 'PRODUCTION', appAppleId: IOS_APP_APPLE_ID },
    { env: Environment.SANDBOX, name: 'SANDBOX', appAppleId: undefined },
  ];

  let lastError: Error | null = null;

  for (const { env, name, appAppleId } of environments) {
    try {
      console.log(`🔐 Trying to validate JWS token with ${name} environment...`);

      // Create verifier with Apple's official library
      const verifier = new SignedDataVerifier(
        appleRootCAs,
        enableOnlineChecks,
        env,
        IOS_BUNDLE_ID,
        appAppleId
      );

      // Verify and decode the transaction
      const decodedTransaction = await verifier.verifyAndDecodeTransaction(jwsToken);

      console.log(`✅ JWS signature verified by Apple library (${name}). Transaction:`, {
        productId: decodedTransaction.productId,
        transactionId: decodedTransaction.transactionId,
        originalTransactionId: decodedTransaction.originalTransactionId,
        purchaseDate: decodedTransaction.purchaseDate,
        environment: decodedTransaction.environment,
      });

      // Verify the product ID matches
      if (decodedTransaction.productId !== productId) {
        return {
          valid: false,
          error: `Product ID mismatch: expected ${productId}, got ${decodedTransaction.productId}`,
        };
      }

      // Return the validated transaction info
      return {
        valid: true,
        transactionId: decodedTransaction.transactionId,
        originalTransactionId: decodedTransaction.originalTransactionId,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error('Unknown error');
      console.log(`⚠️ ${name} validation failed: ${lastError.message}`);
      // Continue to try next environment
    }
  }

  // Both environments failed
  console.error('❌ JWS validation failed in both SANDBOX and PRODUCTION:', lastError);
  return {
    valid: false,
    error: lastError?.message || 'JWS validation failed',
  };
}

/**
 * Validate iOS receipt with Apple
 * Only supports StoreKit 2 JWS tokens
 */
export async function validateAppleReceipt(
  receiptData: string,
  productId: string
): Promise<{
  valid: boolean;
  pending?: boolean;
  transactionId?: string;
  originalTransactionId?: string;
  purchaseToken?: string;
  error?: string;
}> {
  const isJWS = receiptData.startsWith('ey') && receiptData.split('.').length === 3;

  console.log('🍎 validateAppleReceipt called:', {
    productId,
    receiptType: isJWS ? 'JWS/JWT (StoreKit 2)' : 'unknown',
    receiptLength: receiptData.length,
    receiptPreview: receiptData.substring(0, 100) + '...',
  });

  if (!isJWS) {
    console.error('❌ Only StoreKit 2 JWS tokens are supported');
    return {
      valid: false,
      error: 'Only StoreKit 2 receipts are supported. Please update your app to use StoreKit 2.',
    };
  }

  console.log('🔄 Detected StoreKit 2 JWS token - validating with Apple library...');
  const jwsResult = await validateJWSToken(receiptData, productId);

  if (!jwsResult.valid) {
    return {
      valid: false,
      error: jwsResult.error,
    };
  }

  return {
    valid: true,
    transactionId: jwsResult.transactionId,
    originalTransactionId: jwsResult.originalTransactionId,
    purchaseToken: jwsResult.originalTransactionId,
  };
}

/**
 * Validate Android receipt with Google Play
 */
export async function validateGoogleReceipt(
  receiptData: string,
  productId: string,
  packageName: string
): Promise<{
  valid: boolean;
  pending?: boolean;
  orderId?: string;
  purchaseToken?: string;
  error?: string;
}> {
  if (!ANDROID_SERVICE_ACCOUNT) {
    console.warn('⚠️ Google service account not configured - skipping Google receipt validation');
    return { valid: false, error: 'Android validation not configured' };
  }

  try {
    // Parse the receipt (should be a purchase token from Google Play)
    const purchaseToken = receiptData;

    // Get OAuth2 access token using service account
    const accessToken = await getGoogleAccessToken();

    // Verify the purchase with Google Play Developer API
    const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/purchases/products/${productId}/tokens/${purchaseToken}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      return {
        valid: false,
        error: `Google Play API error: ${response.status} ${response.statusText}`,
      };
    }

    const data = (await response.json()) as GoogleReceiptResponse;

    // purchaseState: 0 = purchased, 1 = canceled, 2 = pending
    if (data.purchaseState === 1) {
      return { valid: false, error: 'Purchase canceled' };
    }

    // Handle pending purchases (for slow payment processing)
    if (data.purchaseState === 2) {
      return {
        valid: true,
        pending: true,
        orderId: data.orderId,
        purchaseToken: receiptData,
      };
    }

    // Purchase completed
    if (data.purchaseState === 0) {
      return {
        valid: true,
        orderId: data.orderId,
        purchaseToken: receiptData,
      };
    }

    return { valid: false, error: `Unknown purchase state: ${data.purchaseState}` };
  } catch (error) {
    console.error('❌ Google receipt validation error:', error);
    return {
      valid: false,
      error: error instanceof Error ? error.message : 'Google validation failed',
    };
  }
}

/**
 * Get Google OAuth2 access token using service account
 * Uses Google's official auth library for production-ready implementation
 */
async function getGoogleAccessToken(): Promise<string> {
  const serviceAccount = ANDROID_SERVICE_ACCOUNT!;

  // Create GoogleAuth instance with service account credentials
  const auth = new GoogleAuth({
    credentials: serviceAccount,
    scopes: ['https://www.googleapis.com/auth/androidpublisher'],
  });

  // Get access token
  const client = await auth.getClient();
  const accessTokenResponse = await client.getAccessToken();

  if (!accessTokenResponse.token) {
    throw new Error('Failed to obtain access token from Google');
  }

  return accessTokenResponse.token;
}

/**
 * Validate receipt based on platform
 */
export async function validateReceipt(
  platform: 'ios' | 'android',
  receiptData: string,
  productId: string,
  packageName?: string
): Promise<{
  valid: boolean;
  pending?: boolean;
  transactionId?: string;
  purchaseToken?: string;
  error?: string;
}> {
  if (platform === 'ios') {
    const result = await validateAppleReceipt(receiptData, productId);
    return {
      valid: result.valid,
      pending: result.pending,
      transactionId: result.originalTransactionId || result.transactionId,
      purchaseToken: result.purchaseToken,
      error: result.error,
    };
  }

  if (platform === 'android') {
    if (!packageName) {
      return { valid: false, error: 'Package name required for Android validation' };
    }
    const result = await validateGoogleReceipt(receiptData, productId, packageName);
    return {
      valid: result.valid,
      pending: result.pending,
      transactionId: result.orderId,
      purchaseToken: result.purchaseToken,
      error: result.error,
    };
  }

  return { valid: false, error: 'Unsupported platform' };
}
