import { doc, updateDoc, increment, serverTimestamp, onSnapshot } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { db } from '../config/firebase';

const BATCH_SIZE = 10; // Sync every 10 taps
const SYNC_INTERVAL = 30000; // Sync every 30 seconds
const STORAGE_KEY = '@fidget_tap_pending_taps';

interface PendingTaps {
  count: number;
  lastUpdated: number;
}

class TapSyncService {
  private pendingTaps: number = 0;
  private syncTimer: NodeJS.Timeout | null = null;
  private isSyncing: boolean = false;

  /**
   * Initialize the sync service
   */
  async initialize() {
    // Load any pending taps from storage
    const pending = await this.loadPendingTaps();
    this.pendingTaps = pending.count;

    // Start periodic sync
    this.startPeriodicSync();
  }

  /**
   * Add taps to the pending queue
   */
  async addTap(userId: string, taps: number = 1): Promise<void> {
    this.pendingTaps += taps;
    await this.savePendingTaps();

    // Sync if batch size reached
    if (this.pendingTaps >= BATCH_SIZE) {
      await this.syncTaps(userId);
    }
  }

  /**
   * Sync pending taps to Firestore
   */
  async syncTaps(userId: string): Promise<boolean> {
    if (this.isSyncing || this.pendingTaps === 0) {
      return false;
    }

    this.isSyncing = true;
    const tapsToSync = this.pendingTaps;

    try {
      const userRef = doc(db, 'users', userId);

      await updateDoc(userRef, {
        totalTaps: increment(tapsToSync),
        weeklyTaps: increment(tapsToSync),
        currentBalance: increment(-tapsToSync),
        totalSpentCents: increment(tapsToSync), // $0.01 per tap
        lastTapAt: serverTimestamp(),
        lastSyncedAt: serverTimestamp(),
      });

      // Clear pending taps on success
      this.pendingTaps = 0;
      await this.savePendingTaps();

      console.log(`✅ Synced ${tapsToSync} taps to Firestore`);
      return true;
    } catch (error) {
      console.error('❌ Failed to sync taps:', error);
      // Keep pending taps for retry
      return false;
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Force sync all pending taps
   */
  async forceSyncTaps(userId: string): Promise<void> {
    if (this.pendingTaps > 0) {
      await this.syncTaps(userId);
    }
  }

  /**
   * Update user balance (for purchases)
   */
  async addBalance(userId: string, taps: number, priceCents: number): Promise<void> {
    const userRef = doc(db, 'users', userId);

    await updateDoc(userRef, {
      currentBalance: increment(taps),
      totalSpentCents: increment(priceCents),
      lastSyncedAt: serverTimestamp(),
    });
  }

  /**
   * Update equipped skin
   */
  async updateEquippedSkin(userId: string, skinId: string): Promise<void> {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, {
      equippedSkin: skinId,
    });
  }

  /**
   * Unlock skin
   */
  async unlockSkin(userId: string, skinId: string, costTaps: number): Promise<void> {
    const userRef = doc(db, 'users', userId);

    // Get current unlocked skins
    const currentUser = await this.getCurrentUserData(userId);
    const unlockedSkins = currentUser?.unlockedSkins || ['default'];

    if (!unlockedSkins.includes(skinId)) {
      await updateDoc(userRef, {
        unlockedSkins: [...unlockedSkins, skinId],
        totalTaps: increment(costTaps), // Add cost to total (for unlock tracking)
      });
    }
  }

  /**
   * Unlock achievement
   */
  async unlockAchievement(userId: string, achievementId: string): Promise<void> {
    const userRef = doc(db, 'users', userId);

    const currentUser = await this.getCurrentUserData(userId);
    const unlockedAchievements = currentUser?.unlockedAchievements || [];

    if (!unlockedAchievements.includes(achievementId)) {
      await updateDoc(userRef, {
        unlockedAchievements: [...unlockedAchievements, achievementId],
      });
    }
  }

  /**
   * Subscribe to user data changes
   */
  subscribeToUser(userId: string, callback: (data: any) => void): () => void {
    const userRef = doc(db, 'users', userId);

    const unsubscribe = onSnapshot(userRef, (doc) => {
      if (doc.exists()) {
        callback(doc.data());
      }
    });

    return unsubscribe;
  }

  /**
   * Get current user data
   */
  private async getCurrentUserData(userId: string): Promise<any> {
    const userRef = doc(db, 'users', userId);
    const snapshot = await import('firebase/firestore').then(m => m.getDoc(userRef));
    return snapshot.exists() ? snapshot.data() : null;
  }

  /**
   * Start periodic background sync
   */
  private startPeriodicSync() {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
    }

    this.syncTimer = setInterval(() => {
      // Sync will happen when user is provided
      // This is handled by the context
    }, SYNC_INTERVAL);
  }

  /**
   * Stop periodic sync
   */
  stopPeriodicSync() {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }

  /**
   * Save pending taps to AsyncStorage
   */
  private async savePendingTaps(): Promise<void> {
    const data: PendingTaps = {
      count: this.pendingTaps,
      lastUpdated: Date.now(),
    };
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  /**
   * Load pending taps from AsyncStorage
   */
  private async loadPendingTaps(): Promise<PendingTaps> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEY);
      if (data) {
        return JSON.parse(data);
      }
    } catch (error) {
      console.error('Failed to load pending taps:', error);
    }
    return { count: 0, lastUpdated: Date.now() };
  }

  /**
   * Get pending tap count
   */
  getPendingTaps(): number {
    return this.pendingTaps;
  }
}

// Export singleton instance
export const tapSyncService = new TapSyncService();
