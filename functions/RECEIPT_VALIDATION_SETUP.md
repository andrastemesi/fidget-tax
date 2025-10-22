# Receipt Validation Setup Guide

This guide explains how to set up real receipt validation for iOS (Apple) and Android (Google Play) in-app purchases.

## Current Status

✅ **Dev Mode**: Working - purchases with `platform: 'dev'` or receipts starting with `dev-mode-` skip validation
⚠️ **iOS Production**: Needs configuration (see below)
⚠️ **Android Production**: Needs configuration (see below)

## iOS Receipt Validation Setup

### Step 1: Get App-Specific Shared Secret

1. Go to [App Store Connect](https://appstoreconnect.apple.com/)
2. Select your app
3. Go to **General** > **App Information**
4. Scroll to **App-Specific Shared Secret**
5. Click **Generate** if you don't have one
6. Copy the shared secret

### Step 2: Configure Firebase Functions

Set the iOS shared secret as an environment variable:

```bash
firebase functions:config:set ios.shared_secret="YOUR_SHARED_SECRET_HERE"
```

Or add to `.env` file (for local testing):
```
IOS_SHARED_SECRET=YOUR_SHARED_SECRET_HERE
```

### Step 3: Update Code

The code automatically reads from `process.env.IOS_SHARED_SECRET`. If not set, iOS validation will fail with "iOS validation not configured".

### How it works:
- Validates receipts using Apple's verifyReceipt API
- Automatically handles sandbox vs production environments
- Extracts transaction IDs to prevent duplicate purchases
- Returns detailed error messages for debugging

---

## Android Receipt Validation Setup

### Step 1: Enable Google Play Developer API

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or select existing)
3. Enable **Google Play Android Developer API**
4. Go to **APIs & Services** > **Credentials**

### Step 2: Create Service Account

1. Click **Create Credentials** > **Service Account**
2. Give it a name (e.g., "Fidget Tax IAP Validator")
3. Grant role: **Service Account User**
4. Click **Done**

### Step 3: Create Service Account Key

1. Click on the service account you just created
2. Go to **Keys** tab
3. Click **Add Key** > **Create new key**
4. Choose **JSON** format
5. Download the JSON file

### Step 4: Link Service Account to Google Play

1. Go to [Google Play Console](https://play.google.com/console/)
2. Select your app
3. Go to **Setup** > **API access**
4. Link the Cloud project
5. Grant access to the service account with permission: **View financial data**

### Step 5: Configure Firebase Functions

The service account JSON needs to be stored as an environment variable (minified):

```bash
# Minify the JSON first (remove newlines and spaces)
MINIFIED_JSON=$(cat service-account-key.json | jq -c .)

# Set as Firebase config
firebase functions:config:set android.service_account="$MINIFIED_JSON"
```

Or add to `.env` file (for local testing):
```
ANDROID_SERVICE_ACCOUNT_KEY='{"type":"service_account","project_id":"...","private_key":"...","client_email":"..."}'
```

### How it works:
- Uses Google Play Developer API to verify purchase tokens
- Creates OAuth2 JWT with service account credentials
- Checks purchase state (purchased, canceled, pending)
- Returns order IDs to prevent duplicate purchases

---

## Testing

### Dev Mode (No validation)
```typescript
{
  productId: 'fidget_tax_100',
  receipt: 'dev-mode-123456',
  platform: 'dev'
}
```

### iOS Sandbox Testing
```typescript
{
  productId: 'fidget_tax_100',
  receipt: '<base64-encoded-receipt-from-StoreKit>',
  platform: 'ios'
}
```

### Android Testing
```typescript
{
  productId: 'fidget_tax_100',
  receipt: '<purchase-token-from-Google-Play>',
  platform: 'android',
  packageName: 'com.yourcompany.fidgettax'
}
```

---

## Security Notes

1. **Never commit credentials** - Use Firebase Functions config or environment variables
2. **Rotate secrets regularly** - Change shared secrets and service account keys periodically
3. **Monitor for fraud** - Check Firebase Functions logs for suspicious validation failures
4. **Rate limiting** - Already implemented (200 calls/hour per user)
5. **Duplicate prevention** - Transaction IDs are checked against existing purchases

---

## Troubleshooting

### iOS Validation Fails
- Check if shared secret is set: `firebase functions:config:get`
- Verify receipt is base64-encoded
- Check if receipt is from correct environment (sandbox vs production)
- Look for Apple status codes in logs

### Android Validation Fails
- Verify Google Play Developer API is enabled
- Check service account has correct permissions
- Ensure service account is linked in Google Play Console
- Verify package name matches your app

### "Validation not configured" Error
- Run `firebase functions:config:get` to verify environment variables are set
- Redeploy functions after setting config: `firebase deploy --only functions`

---

## Deployment Checklist

Before going to production:

- [ ] iOS shared secret configured in Firebase Functions
- [ ] Android service account created and configured
- [ ] Service account linked to Google Play Console
- [ ] Tested with real purchases in sandbox/test environments
- [ ] Logs monitored for validation errors
- [ ] Duplicate purchase detection tested
- [ ] Receipt validation errors handled gracefully in client
