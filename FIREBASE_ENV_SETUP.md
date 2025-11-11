# Firebase Environment Variables Setup

This guide explains how to configure Firebase credentials using environment variables for local development and production builds.

## 🔒 Why Use Environment Variables?

- **Security**: No credentials in source control
- **Flexibility**: Different configs for dev/staging/production
- **Easy rotation**: Update secrets without changing code
- **Team collaboration**: Each developer uses their own Firebase project for testing

---

## 📝 Current Configuration

The Firebase config has been moved from hardcoded values to environment variables in `src/config/firebase.ts`.

### Local Development (Expo Go / Dev Client)

For local development, Firebase credentials are configured in `app.json` under `extra.firebase`. This works for:
- Running with `npx expo start`
- Testing with Expo Go
- Development builds

**Current values in `app.json`** (production Firebase project):
```json
{
  "extra": {
    "firebase": {
      "apiKey": "AIzaSyCBijhzCSE7B65glXbfJ2DoX2EWoM5iEQ4",
      "authDomain": "fidget-tax.firebaseapp.com",
      "projectId": "fidget-tax",
      "storageBucket": "fidget-tax.firebasestorage.app",
      "messagingSenderId": "302156072667",
      "appId": "1:302156072667:web:5653f045e0262277022efe",
      "measurementId": "G-WJE4LXHP3T"
    }
  }
}
```

### Production Builds (EAS Build)

For production builds submitted to app stores, use **EAS Secrets** to inject environment-specific credentials.

---

## 🚀 Setup Instructions

### Option 1: Local Development Only (Current Setup)

**No action needed!** The app will use the Firebase config from `app.json`.

### Option 2: Use Different Firebase Projects for Dev/Prod

If you want to use separate Firebase projects for development and production:

#### Step 1: Create Development Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project: `fidget-tax-dev`
3. Add a web app and copy the config

#### Step 2: Update `app.json` with Dev Credentials

Replace the `firebase` section in `app.json` with your dev project credentials:

```json
{
  "extra": {
    "firebase": {
      "apiKey": "your_dev_api_key",
      "authDomain": "fidget-tax-dev.firebaseapp.com",
      "projectId": "fidget-tax-dev",
      // ... other dev credentials
    }
  }
}
```

**Important**: Commit `app.json` with dev credentials. Production credentials will use EAS Secrets.

#### Step 3: Set Production Secrets (EAS Build)

Install EAS CLI (if not already installed):
```bash
npm install -g eas-cli
eas login
```

Set production Firebase secrets:
```bash
# Set secrets for production builds
eas secret:create --scope project --name FIREBASE_API_KEY --value "AIzaSyCBijhzCSE7B65glXbfJ2DoX2EWoM5iEQ4"
eas secret:create --scope project --name FIREBASE_AUTH_DOMAIN --value "fidget-tax.firebaseapp.com"
eas secret:create --scope project --name FIREBASE_PROJECT_ID --value "fidget-tax"
eas secret:create --scope project --name FIREBASE_STORAGE_BUCKET --value "fidget-tax.firebasestorage.app"
eas secret:create --scope project --name FIREBASE_MESSAGING_SENDER_ID --value "302156072667"
eas secret:create --scope project --name FIREBASE_APP_ID --value "1:302156072667:web:5653f045e0262277022efe"
eas secret:create --scope project --name FIREBASE_MEASUREMENT_ID --value "G-WJE4LXHP3T"
```

#### Step 4: Update `app.json` to Use Secrets in Production

Modify `app.json` to read from environment variables in EAS builds:

```json
{
  "extra": {
    "firebase": {
      "apiKey": process.env.FIREBASE_API_KEY || "your_dev_api_key",
      "authDomain": process.env.FIREBASE_AUTH_DOMAIN || "fidget-tax-dev.firebaseapp.com",
      "projectId": process.env.FIREBASE_PROJECT_ID || "fidget-tax-dev",
      "storageBucket": process.env.FIREBASE_STORAGE_BUCKET || "fidget-tax-dev.firebasestorage.app",
      "messagingSenderId": process.env.FIREBASE_MESSAGING_SENDER_ID || "your_dev_sender_id",
      "appId": process.env.FIREBASE_APP_ID || "your_dev_app_id",
      "measurementId": process.env.FIREBASE_MEASUREMENT_ID || "your_dev_measurement_id"
    }
  }
}
```

**Note**: `app.json` doesn't natively support `process.env`. To use this pattern, you need to switch to `app.config.js`:

**Rename `app.json` → `app.config.js`:**
```javascript
module.exports = {
  expo: {
    name: "Fidget Tax",
    slug: "fidget-tax",
    // ... other config
    extra: {
      firebase: {
        apiKey: process.env.FIREBASE_API_KEY || "your_dev_api_key",
        authDomain: process.env.FIREBASE_AUTH_DOMAIN || "fidget-tax-dev.firebaseapp.com",
        projectId: process.env.FIREBASE_PROJECT_ID || "fidget-tax-dev",
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET || "fidget-tax-dev.firebasestorage.app",
        messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || "dev_sender_id",
        appId: process.env.FIREBASE_APP_ID || "dev_app_id",
        measurementId: process.env.FIREBASE_MEASUREMENT_ID || "dev_measurement_id",
      },
      eas: {
        projectId: "92288b50-45c9-4d9a-b7d0-2bdee53b50af"
      }
    }
  }
};
```

---

## 🏗️ Advanced: Multiple Environments (Dev/Staging/Prod)

### Step 1: Create Build Profiles in `eas.json`

```json
{
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "env": {
        "FIREBASE_PROJECT_ID": "fidget-tax-dev"
      }
    },
    "staging": {
      "distribution": "internal",
      "env": {
        "FIREBASE_PROJECT_ID": "fidget-tax-staging"
      }
    },
    "production": {
      "autoIncrement": true
      // Uses EAS Secrets for production
    }
  }
}
```

### Step 2: Set Environment-Specific Secrets

```bash
# Development environment
eas secret:create --scope project --name FIREBASE_API_KEY --value "dev_key" --type string --environment development

# Staging environment
eas secret:create --scope project --name FIREBASE_API_KEY --value "staging_key" --type string --environment staging

# Production environment
eas secret:create --scope project --name FIREBASE_API_KEY --value "prod_key" --type string --environment production
```

### Step 3: Build for Specific Environment

```bash
# Build for development
eas build --platform ios --profile development

# Build for staging
eas build --platform ios --profile staging

# Build for production
eas build --platform ios --profile production
```

---

## 🔍 Verify Configuration

To check which secrets are set:
```bash
eas secret:list
```

To test locally which config is being used:
```bash
npx expo start --clear
# Check console output for Firebase initialization
```

---

## 🔐 Security Best Practices

1. **Never commit `.env.local`** - Already in `.gitignore` ✅
2. **Use EAS Secrets for production** - Credentials encrypted at rest
3. **Rotate credentials** if exposed:
   ```bash
   eas secret:delete --name FIREBASE_API_KEY
   eas secret:create --name FIREBASE_API_KEY --value "new_value"
   ```
4. **Limit Firebase project permissions** - Use service accounts with minimal permissions
5. **Enable App Check** - Already configured in `app.json` ✅

---

## 📚 References

- [Expo Constants Documentation](https://docs.expo.dev/versions/latest/sdk/constants/)
- [EAS Secrets Documentation](https://docs.expo.dev/build-reference/variables/)
- [Firebase Security Rules](https://firebase.google.com/docs/rules)
- [EAS Build Configuration](https://docs.expo.dev/build/eas-json/)

---

## ❓ Troubleshooting

### Error: "Firebase configuration is missing"

**Cause**: The app can't find Firebase credentials.

**Solution**:
1. Check `app.json` has `extra.firebase` section
2. For EAS builds, verify secrets are set: `eas secret:list`
3. Restart Metro bundler: `npx expo start --clear`

### Different configs in development vs production build

**Expected behavior**: Development uses `app.json` values, production uses EAS Secrets.

**To verify**:
```bash
# Local dev - uses app.json
npx expo start

# Production build - uses EAS Secrets
eas build --platform ios --profile production
```

### Need to quickly switch between Firebase projects

**Option 1**: Change values in `app.json` (local dev only)

**Option 2**: Use `app.config.js` with environment variables:
```javascript
const FIREBASE_ENV = process.env.FIREBASE_ENV || 'dev';
const configs = {
  dev: { apiKey: "dev_key", projectId: "fidget-tax-dev" },
  prod: { apiKey: "prod_key", projectId: "fidget-tax" },
};

module.exports = {
  expo: {
    extra: {
      firebase: configs[FIREBASE_ENV]
    }
  }
};
```

Then run:
```bash
FIREBASE_ENV=prod npx expo start
```
