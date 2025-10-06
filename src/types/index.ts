// User types
export interface User {
  userId: string;
  displayName: string;
  totalTaps: number;
  totalSpentCents: number;
  currentBalance: number;
  weeklyTaps: number;
  createdAt: Date;
  lastTapAt: Date;
  lastSyncedAt: Date;
  unlockedAchievements: string[];
  unlockedSkins: string[];
  equippedSkin: string;
}

// Leaderboard types
export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  totalTaps: number;
  totalSpent: number; // in cents
  weeklyTaps: number;
  lastUpdated: Date;
  rank?: number;
}

export type LeaderboardType = 'allTimeTaps' | 'allTimeSpent' | 'weekly';

// IAP types
export interface TapBundle {
  productId: string;
  taps: number;
  price: string;
  priceCents: number;
  title: string;
  description: string;
  badge?: string; // e.g., "Most Popular"
}

export interface Purchase {
  purchaseId: string;
  productId: string;
  tapsAdded: number;
  priceCents: number;
  purchasedAt: Date;
  receipt: string;
}

// Context types
export interface TapContextValue {
  currentBalance: number;
  totalTaps: number;
  totalSpentCents: number;
  freeTapsRemaining: number;
  isLoading: boolean;
  tap: () => Promise<void>;
  addTaps: (amount: number) => Promise<void>;
  syncBalance: () => Promise<void>;
}

export interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signInAnonymously: () => Promise<void>;
  updateDisplayName: (name: string) => Promise<void>;
  refreshUser: () => Promise<void>;
}

// Tap sync types
export interface TapBatch {
  userId: string;
  taps: number;
  timestamp: Date;
}

// Cloud Function types
export interface SyncTapsRequest {
  userId: string;
  tapsToAdd: number;
  clientTimestamp: number;
}

export interface SyncTapsResponse {
  success: boolean;
  newBalance: number;
  newTotalTaps: number;
  error?: string;
}

export interface ValidatePurchaseRequest {
  userId: string;
  productId: string;
  receipt: string;
  platform: 'ios' | 'android';
}

export interface ValidatePurchaseResponse {
  success: boolean;
  tapsAdded?: number;
  newBalance?: number;
  error?: string;
}
