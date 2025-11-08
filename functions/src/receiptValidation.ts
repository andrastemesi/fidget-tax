import fetch from 'node-fetch';
import * as functions from 'firebase-functions';
import { GoogleAuth } from 'google-auth-library';

/**
 * Receipt validation for iOS and Android in-app purchases
 *
 * Setup instructions:
 * 1. iOS: Get shared secret from App Store Connect > App > General > App Information > App-Specific Shared Secret
 * 2. Android: Enable Google Play Developer API and create a service account with necessary permissions
 */

// Get config from Firebase Functions config
const config = functions.config();
const IOS_SHARED_SECRET = config.ios?.shared_secret || '';
// Don't stringify - use the object directly
const ANDROID_SERVICE_ACCOUNT = config.android?.service_account || null;

interface AppleReceiptResponse {
  status: number;
  receipt?: {
    in_app: Array<{
      product_id: string;
      transaction_id: string;
      original_transaction_id: string;
      purchase_date_ms: string;
    }>;
  };
  'latest_receipt_info'?: Array<{
    product_id: string;
    transaction_id: string;
    original_transaction_id: string;
    purchase_date_ms: string;
  }>;
}

interface GoogleReceiptResponse {
  purchaseTimeMillis: string;
  purchaseState: number;
  consumptionState: number;
  orderId: string;
  productId: string;
}

/**
 * Validate iOS receipt with Apple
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
  if (!IOS_SHARED_SECRET) {
    console.warn('⚠️ iOS shared secret not configured - skipping Apple receipt validation');
    return { valid: false, error: 'iOS validation not configured' };
  }

  try {
    // Try production endpoint first
    let response = await verifyWithApple(receiptData, false);

    // If status is 21007, receipt is from sandbox - try sandbox endpoint
    if (response.status === 21007) {
      console.log('📱 Receipt is from sandbox, retrying with sandbox endpoint');
      response = await verifyWithApple(receiptData, true);
    }

    // Status codes: https://developer.apple.com/documentation/appstorereceipts/status
    if (response.status !== 0) {
      const errorMessages: Record<number, string> = {
        21000: 'The App Store could not read the JSON object',
        21002: 'The data in the receipt-data property was malformed',
        21003: 'The receipt could not be authenticated',
        21004: 'The shared secret does not match',
        21005: 'The receipt server is not currently available',
        21006: 'This receipt is valid but the subscription has expired',
        21007: 'This receipt is from the test environment',
        21008: 'This receipt is from the production environment',
        21010: 'This receipt could not be authorized',
      };
      return {
        valid: false,
        error: errorMessages[response.status] || `Apple validation failed with status ${response.status}`,
      };
    }

    // Find the purchase for this product
    const purchases = response.latest_receipt_info || response.receipt?.in_app || [];
    const purchase = purchases.find((p) => p.product_id === productId);

    if (!purchase) {
      return { valid: false, error: 'Product not found in receipt' };
    }

    return {
      valid: true,
      transactionId: purchase.transaction_id,
      originalTransactionId: purchase.original_transaction_id,
      purchaseToken: purchase.original_transaction_id, // Use original transaction ID as receipt token
    };
  } catch (error) {
    console.error('❌ Apple receipt validation error:', error);
    return {
      valid: false,
      error: error instanceof Error ? error.message : 'Apple validation failed',
    };
  }
}

async function verifyWithApple(receiptData: string, sandbox: boolean): Promise<AppleReceiptResponse> {
  const endpoint = sandbox
    ? 'https://sandbox.itunes.apple.com/verifyReceipt'
    : 'https://buy.itunes.apple.com/verifyReceipt';

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      'receipt-data': receiptData,
      password: IOS_SHARED_SECRET,
      'exclude-old-transactions': true,
    }),
  });

  return (await response.json()) as AppleReceiptResponse;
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
  platform: 'ios' | 'android' | 'dev',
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
  // Skip validation for dev mode
  if (platform === 'dev' || receiptData.startsWith('dev-mode-')) {
    console.log('🔧 Dev mode purchase - skipping validation');
    return { valid: true, transactionId: receiptData };
  }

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
