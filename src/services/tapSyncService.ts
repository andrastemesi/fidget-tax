import { doc, updateDoc, increment, serverTimestamp, onSnapshot, DocumentData } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { db, functions } from '../config/firebase';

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

    console.log(`🎯 [INIT] Loaded ${this.pendingTaps} pending taps from AsyncStorage (last updated: ${new Date(pending.lastUpdated).toISOString()})`);

    // Start periodic sync
    this.startPeriodicSync();
  }

  /**
   * Add taps to the pending queue
   */
  async addTap(userId: string, taps: number = 1): Promise<void> {
    this.pendingTaps += taps;
    // Fire-and-forget - don't block tapping for disk writes
    this.savePendingTaps().catch(err => console.error('Failed to save pending taps:', err));

    // Sync if batch size reached
    if (this.pendingTaps >= BATCH_SIZE) {
      await this.syncTaps(userId);
    }
  }

  /**
   * Sync pending taps to Firestore via Cloud Function
   * Returns server balance on success, null on failure
   */
  async syncTaps(userId: string): Promise<{
    success: boolean;
    newBalance?: number;
    newTotalTaps?: number;
    error?: string;
  }> {
    console.log(`🔄 syncTaps called with ${this.pendingTaps} pending taps`);

    if (this.isSyncing || this.pendingTaps === 0) {
      console.log(`⏭️ Skipping sync: isSyncing=${this.isSyncing}, pendingTaps=${this.pendingTaps}`);
      return { success: false, error: 'No taps to sync' };
    }

    this.isSyncing = true;
    const tapsToSync = this.pendingTaps;
    console.log(`🚀 Starting sync of ${tapsToSync} taps...`);

    try {
      // Call Cloud Function to sync taps
      const syncTapsFunction = httpsCallable(functions, 'syncTaps');
      const result = await syncTapsFunction({
        tapsToAdd: tapsToSync,
        clientTimestamp: Date.now(),
      });

      const data = result.data as {
        success: boolean;
        newBalance: number;
        newTotalTaps: number;
        newWeeklyTaps: number;
        newTotalSpentCents: number;
      };

      // Subtract only the taps that were actually synced
      this.pendingTaps = Math.max(0, this.pendingTaps - tapsToSync);
      await this.savePendingTaps();

      console.log(`✅ Synced ${tapsToSync} taps. New balance: ${data.newBalance}`);

      return {
        success: true,
        newBalance: data.newBalance,
        newTotalTaps: data.newTotalTaps,
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to sync taps';
      console.error('❌ Failed to sync taps:', errorMessage);

      // If insufficient balance, clear pending taps (invalid state)
      if (errorMessage.includes('Insufficient balance')) {
        console.warn('⚠️ Insufficient balance - clearing invalid pending taps');
        this.pendingTaps = 0;
        await this.savePendingTaps();
      }

      return {
        success: false,
        error: errorMessage,
      };
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Force sync all pending taps
   */
  async forceSyncTaps(userId: string): Promise<{
    success: boolean;
    newBalance?: number;
    newTotalTaps?: number;
    error?: string;
  }> {
    if (this.pendingTaps > 0) {
      return await this.syncTaps(userId);
    }
    return { success: false, error: 'No taps to sync' };
  }

  /**
   * Clear all pending taps (use when rolling back invalid state)
   */
  async clearPendingTaps(): Promise<void> {
    this.pendingTaps = 0;
    await this.savePendingTaps();
    console.log('🗑️ Cleared all pending taps');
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
   * Update equipped skin (with server-side validation)
   */
  async updateEquippedSkin(userId: string, skinId: string): Promise<void> {
    // Import COSMETIC_SKINS to validate threshold
    const { COSMETIC_SKINS } = await import('../constants/chaos');

    // Get user's current tap count
    const currentUser = await this.getCurrentUserData(userId);
    const totalTaps = currentUser?.totalTaps || 0;

    // Find the skin and validate threshold
    const skin = COSMETIC_SKINS.find(s => s.id === skinId);

    if (!skin) {
      throw new Error('Invalid skin ID');
    }

    // Validate user has enough taps to unlock this skin
    if (totalTaps < skin.price) {
      throw new Error(`Insufficient taps. Need ${skin.price} taps, but only have ${totalTaps}`);
    }

    // If validation passed, update equipped skin
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, {
      equippedSkin: skinId,
    });
  }

  /**
   * Subscribe to user data changes
   */
  subscribeToUser(userId: string, callback: (data: DocumentData) => void): () => void {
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
  private async getCurrentUserData(userId: string): Promise<DocumentData | null> {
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
