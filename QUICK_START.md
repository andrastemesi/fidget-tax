# 🚀 Quick Start - Test Backend Locally

## Install Dependencies

```bash
# Install Cloud Functions dependencies
cd functions
npm install
cd ..

# Install app dependencies (if not done already)
npm install
```

## Start the App

```bash
npx expo start
```

Press `w` for web or scan QR code with Expo Go app.

---

## Test Checklist

### ✅ 1. Tap Syncing

**What to test:**
- Tap screen 10+ times
- Watch console logs for "✅ Synced X taps to Firestore"
- Check Firebase Console → Firestore → `users` collection
- Your user document should show:
  - `totalTaps` increasing
  - `currentBalance` decreasing
  - `weeklyTaps` increasing
  - `totalSpentCents` increasing

**Expected behavior:**
- First 10 taps: Queued locally
- After 10 taps: Auto-syncs to Firestore
- Every 30 seconds: Auto-syncs pending taps

**Check Firebase Console:**
```
Firebase Console → Firestore → users → [your_user_id]

Should see:
{
  totalTaps: 10,
  currentBalance: 0,  // Started with 5 free
  totalSpentCents: 10,
  weeklyTaps: 10,
  lastTapAt: <timestamp>,
  lastSyncedAt: <timestamp>
}
```

---

### ✅ 2. Offline Support

**What to test:**
- Turn off Wi-Fi
- Tap screen 20 times
- Turn Wi-Fi back on
- Wait 30 seconds

**Expected behavior:**
- Taps queued in AsyncStorage while offline
- When online, taps sync automatically
- Firebase Console shows all 20 taps

---

### ✅ 3. Real-time Updates

**What to test:**
- Open app on 2 devices (or 2 browser tabs)
- Tap on Device 1
- Watch Device 2's tap counter

**Expected behavior:**
- Device 2 updates in real-time
- Balance changes reflect on both devices
- No manual refresh needed

---

### ✅ 4. Leaderboard

**What to test:**
- Go to Leaderboard tab
- Tap to increase your taps
- Check if your rank updates

**Expected behavior:**
- Shows "Loading shame list..." initially
- Displays list of users sorted by taps
- Your rank shows at bottom
- Updates when you tap more

**If empty:**
Create test users in Firebase Console:
```
Firestore → users → Add document:

User 1:
ID: test_user_1
{
  displayName: "TestTapper",
  totalTaps: 1000,
  totalSpentCents: 1000,
  weeklyTaps: 500,
  currentBalance: 100,
  createdAt: <timestamp>,
  lastTapAt: <timestamp>,
  lastSyncedAt: <timestamp>,
  unlockedAchievements: [],
  unlockedSkins: ["default"],
  equippedSkin: "default"
}
```

---

### ✅ 5. Achievements

**What to test:**
- Tap to 100 taps total
- Watch for achievement popup

**Expected behavior:**
- At 100 taps: "💸 First Dollar Wasted" appears
- Gold popup with emoji
- "📱 SHARE" button works
- Achievement saved to Firestore

**Check Firebase:**
```
users → [your_user_id] → unlockedAchievements

Should include: ["first_dollar_wasted"]
```

---

### ✅ 6. Cosmetic Skins

**What to test:**
- Go to Profile tab
- Scroll to "TAP SKINS"
- Tap to 500 taps total
- Go back to Profile
- Tap "Self Awareness 🤡" skin
- Tap "UNLOCK"
- Tap again to equip
- Return to Home screen

**Expected behavior:**
- Locked skins show "🔒 X taps to unlock"
- At 500 taps, "Self Awareness" unlocks
- Tap to equip
- Main tap emoji changes to 🤡
- Change persists across app restarts

**Check Firebase:**
```
users → [your_user_id]

{
  unlockedSkins: ["default", "self_awareness"],
  equippedSkin: "self_awareness"
}
```

---

### ✅ 7. Shop (IAP Placeholder)

**What to test:**
- Go to Shop tab
- Tap "Buy This Regret" on any bundle

**Expected behavior (in dev mode):**
- Shows alert: "Purchases Unavailable"
- Explains IAP not configured
- Doesn't crash

**After configuring IAP products:**
- Shows OS payment dialog
- Validates with Cloud Function
- Adds taps to balance

---

### ✅ 8. Background/Foreground Sync

**What to test:**
- Tap 5 times (not enough to auto-sync)
- Close app (background)
- Reopen app

**Expected behavior:**
- On background: Force syncs pending taps
- On foreground: Refreshes user data from Firestore
- Tap count matches on both devices

**Check logs:**
```
✅ Synced 5 taps to Firestore (on background)
```

---

## Firebase Console Checks

### 1. Check User Document

```
Firebase Console → Firestore → users → [your_user_id]
```

Should have all fields:
- ✅ `displayName`
- ✅ `totalTaps`
- ✅ `currentBalance`
- ✅ `totalSpentCents`
- ✅ `weeklyTaps`
- ✅ `createdAt`
- ✅ `lastTapAt`
- ✅ `lastSyncedAt`
- ✅ `unlockedAchievements` (array)
- ✅ `unlockedSkins` (array)
- ✅ `equippedSkin` (string)

### 2. Check Console Logs

**Look for:**
```
✅ Synced 10 taps to Firestore
✅ IAP connected
✅ Loaded 5 products
```

**Errors to watch for:**
```
❌ Failed to sync taps: [error]
❌ IAP initialization error: [error]
❌ Error fetching leaderboard: [error]
```

---

## Common Issues

### Issue: "Permission denied" when tapping

**Cause:** User not authenticated or security rules not deployed

**Fix:**
```bash
# Deploy security rules
firebase deploy --only firestore:rules

# Or check if user is signed in
console.log(auth.currentUser); // Should not be null
```

---

### Issue: Leaderboard empty

**Cause:** No users in database yet

**Fix:** Tap more to add yourself, or create test users in Firebase Console.

---

### Issue: Taps not syncing

**Cause:** Firestore offline or network error

**Fix:**
- Check internet connection
- Check Firebase Console for errors
- Look for sync errors in console logs

---

### Issue: Skins not unlocking

**Cause:** Total taps not reaching threshold

**Fix:**
- Check `totalTaps` in Firebase Console
- Thresholds: 500, 1000, 2000, 5000, 10000
- Tap more to reach threshold

---

## Development Tips

### 1. Reset User Data

To test from scratch:

**Option A: Delete user in Firebase**
```
Firebase Console → Firestore → users → [delete your user]
```
Then restart app (creates new user with 5 free taps).

**Option B: Reset specific fields**
```
Firebase Console → Firestore → users → [your_user_id]

Set:
- totalTaps: 0
- currentBalance: 5
- weeklyTaps: 0
- totalSpentCents: 0
- unlockedAchievements: []
- unlockedSkins: ["default"]
- equippedSkin: "default"
```

### 2. View Real-time Logs

```bash
# Terminal 1: Start app
npx expo start

# Terminal 2: Watch Firebase logs
firebase functions:log --only syncTaps

# Terminal 3: Monitor Firestore
# (Use Firebase Console in browser)
```

### 3. Test Rate Limiting

Tap very fast (20+ taps/second):
- Should see error in console
- Cloud Function blocks excessive taps
- Prevents cheating

---

## Next: Deploy to Production

Once local testing passes:

1. **Deploy Cloud Functions:**
   ```bash
   firebase deploy --only functions
   ```

2. **Configure IAP Products:**
   - App Store Connect
   - Google Play Console

3. **Test on Physical Device:**
   - IAP only works on real devices
   - TestFlight (iOS) or Internal Testing (Android)

4. **Launch! 🚀**

---

**Everything working?** → See `BACKEND_DEPLOYMENT.md` for production deployment steps.
