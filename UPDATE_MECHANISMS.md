# Fidget Tax - Update Mechanisms Explained

This document explains when and how the app requests data from the backend, and where optimistic updates occur.

## 🎯 HOME SCREEN (Tap Counter)

### ⚡ OPTIMISTIC UPDATES
**When**: Every time user taps the button
**What happens**:
1. UI updates **immediately** (tap count +1, balance -1)
2. Tap is added to local sync queue
3. **No backend call yet** - feels instant!

**Log markers**:
- `⚡ [OPTIMISTIC UPDATE]` - UI updating before server knows
- `📊 [OPTIMISTIC UPDATE]` - Local state values
- `✅ [SYNC QUEUE]` - Tap added to queue, waiting for backend sync

### 📤 BACKEND REQUESTS - When We Call the Server

#### 1. **Batch Sync (Every 10 Taps)**
**Trigger**: `tapSyncService.addTap()` checks if 10+ taps are pending
**Cloud Function**: `syncTaps`
**Log markers**:
- `🚨 [SYNC TRIGGER] Batch size of 10 reached`
- `📤 [BACKEND REQUEST] Calling syncTaps Cloud Function`

#### 2. **Polling (Every 30 Seconds)**
**Trigger**: `setInterval` fires if pending taps exist
**Cloud Function**: `syncTaps`
**Log markers**:
- `🔄 [POLLING] Starting 30-second sync timer`
- `⏰ [POLLING] 30-second timer triggered`
- `📤 [BACKEND REQUEST] Calling syncTaps Cloud Function`

#### 3. **Background Sync**
**Trigger**: User minimizes/closes app
**Cloud Function**: `syncTaps`
**Log markers**:
- `🌙 [APP STATE] Going to background`
- `📤 [BACKEND REQUEST] Background sync`

#### 4. **Foreground Refresh**
**Trigger**: User returns to app from background
**Backend**: Direct Firestore document fetch (not Cloud Function)
**Log markers**:
- `☀️ [APP STATE] Coming to foreground`
- `📤 [BACKEND REQUEST] Fetching fresh user document from Firestore`

### 📥 BACKEND RESPONSES

**What we receive**:
- `newBalance` - Updated tap balance
- `newTotalTaps` - Total lifetime taps
- `success` - Whether sync worked

**Log markers**:
- `✅ [BACKEND RESPONSE] syncTaps successful`
- `📊 [UI UPDATE] Applying server state to UI` - When we have no pending taps
- `⏸️ [UI UPDATE] Preserving optimistic updates` - When more taps are queued
- `📥 [BACKEND RESPONSE] User data refreshed from AuthContext` - When user doc updates

### 🔄 Update Strategy
```
User taps → Optimistic UI update (instant)
         ↓
      Queue tap for sync
         ↓
Wait for trigger:
  - 10 taps batched, OR
  - 30 seconds elapsed, OR
  - App going to background
         ↓
Call backend (syncTaps)
         ↓
Receive response
         ↓
If no pending taps:
  → Apply server state to UI
Else:
  → Keep optimistic updates (more taps queued)
```

---

## 📊 LEADERBOARD SCREEN

### 📤 BACKEND REQUESTS - Polling Only (No Optimistic Updates)

#### 1. **Initial Load**
**Trigger**: User switches to leaderboard tab
**Cloud Function**: `getLeaderboard`
**Log markers**:
- `🎯 [LEADERBOARD] Screen focused - starting polling`
- `📤 [BACKEND REQUEST] Initial leaderboard fetch on focus`

#### 2. **Polling (Every 30 Seconds)**
**Trigger**: `setInterval` while screen is focused
**Cloud Function**: `getLeaderboard`
**Log markers**:
- `🔄 [POLLING] Starting 30s poll interval for leaderboard`
- `⏰ [POLLING] Interval triggered - fetching leaderboard`
- `📤 [BACKEND REQUEST] Calling getLeaderboard Cloud Function`

#### 3. **Stop Polling**
**Trigger**: User switches away from leaderboard tab
**Log markers**:
- `🛑 [LEADERBOARD] Screen unfocused - stopping polling`

### 📥 BACKEND RESPONSES

**What we receive**:
- `entries` - Top 10 leaderboard users
- `currentUserRank` - Your rank
- `currentUserValue` - Your tap count
- `totalUsers` - Total users in system

**Log markers**:
- `✅ [BACKEND RESPONSE] getLeaderboard successful`
- `💾 [CONTEXT] Leaderboard data stored in shared context` - For profile screen

### 🔄 Update Strategy
```
User opens leaderboard tab
         ↓
Immediate fetch (getLeaderboard)
         ↓
Start 30s polling interval
         ↓
Every 30s: fetch leaderboard again
         ↓
User switches tab → Stop polling
```

**No optimistic updates** - always shows server data

---

## 👤 PROFILE SCREEN

### 📥 NO BACKEND REQUESTS

**Data source**: Shared context from leaderboard
**Updates**: Only when user visits leaderboard tab

**Log markers**:
- None - profile reads from cached context

### 🔄 Update Strategy
```
User visits leaderboard → Data fetched & stored in context
         ↓
User visits profile → Reads from context (no API call)
         ↓
Rank displayed is from last leaderboard visit
```

**Zero API calls** - most efficient approach!

---

## 🎛️ COST OPTIMIZATION SUMMARY

### What We REMOVED:
❌ **Real-time Firestore listeners** (`onSnapshot`)
  - Cost: ~$4.32/day for 100 users
  - Fired on every document change
  - Log marker (removed): `📥 Real-time update from server`

### What We USE:
✅ **Optimistic updates** - Instant UI, no backend call
✅ **Batch syncing** - Every 10 taps OR 30 seconds
✅ **Focus-based polling** - Only when screen is visible
✅ **Shared context** - Profile reads leaderboard data (no API)

### Result:
- **97% cost reduction** (~$0.13/day for 100 users)
- **Instant UI feedback** (optimistic updates)
- **Efficient batching** (10 taps or 30s intervals)
- **User never notices** the optimization

---

## 🔍 HOW TO TRACE UPDATES IN LOGS

### Looking for backend calls:
```
📤 [BACKEND REQUEST]  - We're calling the server
✅ [BACKEND RESPONSE] - Server responded successfully
❌ [BACKEND RESPONSE] - Server call failed
```

### Looking for UI updates:
```
⚡ [OPTIMISTIC UPDATE] - UI updated before server knows
📊 [UI UPDATE]         - Applying server state to UI
⏸️ [UI UPDATE]         - Preserving optimistic updates
```

### Looking for polling:
```
🔄 [POLLING]  - Polling started/configured
⏰ [POLLING]  - Polling interval triggered
🛑 [POLLING]  - Polling stopped
```

### Looking for app state:
```
🌙 [APP STATE] - Going to background
☀️ [APP STATE] - Coming to foreground
```

---

## 📋 QUICK REFERENCE

| Screen | Optimistic Updates | Backend Calls | Frequency |
|--------|-------------------|---------------|-----------|
| **Home** | ✅ Yes (taps) | `syncTaps` | Every 10 taps OR 30s |
| **Leaderboard** | ❌ No | `getLeaderboard` | Initial + every 30s while focused |
| **Profile** | ❌ No | None | Reads from context |
| **Shop** | ❌ No | `validatePurchase` | On purchase only |

## 🎯 Key Principles

1. **Optimistic for user actions** (taps) - Instant feedback
2. **Polling for shared data** (leaderboard) - Keep it fresh
3. **Caching for static data** (profile rank) - Zero cost
4. **Batching for efficiency** (10 taps) - Reduce API calls
5. **Focus-aware** - Only poll when user is looking
