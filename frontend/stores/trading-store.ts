'use client';

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import {
  MarketData,
  MarketRegime,
  OptionChainData,
  TradingSignal,
  RiskWarning,
  StrategySetup
} from '@/types/trading';

interface TradingState {
  // Market Data
  marketData: MarketData | null;
  marketRegime: MarketRegime | null;
  optionChain: Map<number, OptionChainData>;

  // Signals
  activeSignals: TradingSignal[];
  signalHistory: TradingSignal[];

  // Risk Management
  riskWarnings: RiskWarning[];

  // Strategy Setups
  strategySetups: StrategySetup[];

  // UI State
  selectedSignal: TradingSignal | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  setMarketData: (data: MarketData) => void;
  setMarketRegime: (regime: MarketRegime) => void;
  setOptionChain: (chain: Map<number, OptionChainData>) => void;

  addSignal: (signal: TradingSignal) => void;
  removeSignal: (signalId: string) => void;
  setActiveSignals: (signals: TradingSignal[]) => void;

  addRiskWarning: (warning: RiskWarning) => void;
  clearRiskWarnings: () => void;

  setStrategySetups: (setups: StrategySetup[]) => void;

  setSelectedSignal: (signal: TradingSignal | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;

  // Computed values
  getSignalsByConfidence: (grade: 'A' | 'B' | 'C') => TradingSignal[];
  getActiveWarnings: () => RiskWarning[];
  hasHighRiskWarnings: () => boolean;
}

export const useTradingStore = create<TradingState>()(
  subscribeWithSelector((set, get) => ({
    // Initial state
    marketData: null,
    marketRegime: null,
    optionChain: new Map(),
    activeSignals: [],
    signalHistory: [],
    riskWarnings: [],
    strategySetups: [],
    selectedSignal: null,
    isLoading: false,
    error: null,

    // Market Data Actions
    setMarketData: (data) => set({ marketData: data }),

    setMarketRegime: (regime) => set({ marketRegime: regime }),

    setOptionChain: (chain) => set({ optionChain: chain }),

    // Signal Actions
    addSignal: (signal) => set((state) => {
      const newActiveSignals = [...state.activeSignals];

      const existingIndex = newActiveSignals.findIndex(s => s.id === signal.id);
      if (existingIndex >= 0) {
        newActiveSignals[existingIndex] = signal;
      } else {
        newActiveSignals.push(signal);
      }

      // Remove expired signals
      const now = new Date();
      const validSignals = newActiveSignals.filter(s =>
        new Date(s.validUntil) > now
      );

      return {
        activeSignals: validSignals,
        signalHistory: [...state.signalHistory, signal].slice(-100) // Keep last 100
      };
    }),

    removeSignal: (signalId) => set((state) => ({
      activeSignals: state.activeSignals.filter(s => s.id !== signalId)
    })),

    setActiveSignals: (signals) => {
      const now = new Date();
      const validSignals = signals.filter(s =>
        new Date(s.validUntil) > now
      );
      set({ activeSignals: validSignals });
    },

    // Risk Warning Actions
    addRiskWarning: (warning) => set((state) => {
      const newWarnings = [warning, ...state.riskWarnings];
      return {
        riskWarnings: newWarnings.slice(0, 50) // Keep last 50 warnings
      };
    }),

    clearRiskWarnings: () => set({ riskWarnings: [] }),

    // Strategy Setup Actions
    setStrategySetups: (setups) => set({ strategySetups: setups }),

    // UI Actions
    setSelectedSignal: (signal) => set({ selectedSignal: signal }),
    setLoading: (loading) => set({ isLoading: loading }),
    setError: (error) => set({ error }),

    // Computed values
    getSignalsByConfidence: (grade) => {
      const { activeSignals } = get();
      return activeSignals.filter(signal => signal.confidence === grade);
    },

    getActiveWarnings: () => {
      const { riskWarnings } = get();
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      return riskWarnings.filter(warning =>
        new Date(warning.timestamp) > fiveMinutesAgo
      );
    },

    hasHighRiskWarnings: () => {
      const activeWarnings = get().getActiveWarnings();
      return activeWarnings.some(warning => warning.severity === 'HIGH');
    }
  }))
);

// Subscribe to state changes for logging/debugging
if (typeof window !== 'undefined') {
  useTradingStore.subscribe(
    (state) => state.activeSignals,
    (activeSignals, previousActiveSignals) => {
      if (activeSignals.length !== previousActiveSignals.length) {
        console.log(`Active signals updated: ${activeSignals.length} signals`);
      }
    }
  );

  useTradingStore.subscribe(
    (state) => state.riskWarnings,
    (riskWarnings, previousRiskWarnings) => {
      if (riskWarnings.length > previousRiskWarnings.length) {
        const latestWarning = riskWarnings[0];
        console.warn(`New risk warning: ${latestWarning.message}`);
      }
    }
  );
}