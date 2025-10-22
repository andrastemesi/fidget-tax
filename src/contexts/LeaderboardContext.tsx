import React, { createContext, useContext, useState, useCallback } from 'react';

interface LeaderboardData {
  currentUserRank: number | null;
  currentUserValue: number;
  currentUserSpentCents: number;
  totalUsers: number;
  lastUpdated: Date | null;
}

interface LeaderboardContextValue {
  leaderboardData: LeaderboardData;
  setLeaderboardData: (data: Partial<LeaderboardData>) => void;
}

const LeaderboardContext = createContext<LeaderboardContextValue | undefined>(undefined);

export function LeaderboardProvider({ children }: { children: React.ReactNode }) {
  const [leaderboardData, setLeaderboardDataState] = useState<LeaderboardData>({
    currentUserRank: null,
    currentUserValue: 0,
    currentUserSpentCents: 0,
    totalUsers: 0,
    lastUpdated: null,
  });

  const setLeaderboardData = useCallback((data: Partial<LeaderboardData>) => {
    setLeaderboardDataState((prev) => ({
      ...prev,
      ...data,
      lastUpdated: new Date(),
    }));
  }, []);

  return (
    <LeaderboardContext.Provider value={{ leaderboardData, setLeaderboardData }}>
      {children}
    </LeaderboardContext.Provider>
  );
}

export function useLeaderboardData() {
  const context = useContext(LeaderboardContext);
  if (context === undefined) {
    throw new Error('useLeaderboardData must be used within a LeaderboardProvider');
  }
  return context;
}
