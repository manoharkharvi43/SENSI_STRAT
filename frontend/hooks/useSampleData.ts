'use client';

import { useEffect } from 'react';
import { useTradingStore } from '@/stores/trading-store';
import { TradingSignal } from '@/types/trading';

export function useSampleData() {
  const { setActiveSignals, activeSignals } = useTradingStore();

  useEffect(() => {
    // Only add sample data if there are no active signals
    if (activeSignals.length === 0) {
      const sampleSignals: TradingSignal[] = [
        {
          id: 'signal-1',
          symbol: 'NIFTY',
          strategy: 'VWAP Pullback Continuation',
          marketRegime: 'TREND_MOMENTUM',
          direction: 'CALL',
          entryZone: {
            min: 19480,
            max: 19520
          },
          strikeType: 'ATM',
          confidence: 'A',
          riskLevel: 'LOW',
          reasoning: [
            'Strong bullish momentum above VWAP',
            'High volume confirmation',
            'EMA alignment supports upward move'
          ],
          validUntil: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(), // 2 hours from now
          timestamp: new Date().toISOString(),
          metadata: {
            currentPrice: 19500,
            targetPrice: 19580,
            stopLoss: 19420,
            expectedMove: 80,
            ivRank: 65,
            deltaSuggestion: 0.45,
            thetaWarning: false
          }
        },
        {
          id: 'signal-2',
          symbol: 'BANKNIFTY',
          strategy: 'Breakout',
          marketRegime: 'BREAKOUT_VOLATILITY_EXPANSION',
          direction: 'PUT',
          entryZone: {
            min: 51200,
            max: 51300
          },
          strikeType: 'OTM_1',
          confidence: 'B',
          riskLevel: 'MEDIUM',
          reasoning: [
            'Breaking key resistance level',
            'Volume surge detected',
            'IV expansion favorable'
          ],
          validUntil: new Date(Date.now() + 1.5 * 60 * 60 * 1000).toISOString(), // 1.5 hours from now
          timestamp: new Date(Date.now() - 5 * 60 * 1000).toISOString(), // 5 minutes ago
          metadata: {
            currentPrice: 51250,
            targetPrice: 51100,
            stopLoss: 51350,
            expectedMove: 150,
            ivRank: 45,
            deltaSuggestion: -0.30,
            thetaWarning: false
          }
        },
        {
          id: 'signal-3',
          symbol: 'NIFTY',
          strategy: 'Trap Detection',
          marketRegime: 'RANGE_LOW_VOLATILITY',
          direction: 'PUT',
          entryZone: {
            min: 19450,
            max: 19480
          },
          strikeType: 'ITM_1',
          confidence: 'C',
          riskLevel: 'HIGH',
          reasoning: [
            'Fake breakout pattern detected',
            'Low volume on move',
            'Rejection at key level'
          ],
          validUntil: new Date(Date.now() + 45 * 60 * 1000).toISOString(), // 45 minutes from now
          timestamp: new Date(Date.now() - 10 * 60 * 1000).toISOString(), // 10 minutes ago
          metadata: {
            currentPrice: 19465,
            targetPrice: 19400,
            stopLoss: 19500,
            expectedMove: 65,
            ivRank: 25,
            deltaSuggestion: -0.55,
            thetaWarning: true
          }
        },
        {
          id: 'signal-4',
          symbol: 'BANKNIFTY',
          strategy: 'VWAP Pullback Continuation',
          marketRegime: 'TREND_MOMENTUM',
          direction: 'CALL',
          entryZone: {
            min: 51150,
            max: 51200
          },
          strikeType: 'ATM',
          confidence: 'A',
          riskLevel: 'LOW',
          reasoning: [
            'Perfect pullback to VWAP',
            'Strong institutional buying',
            'Favorable risk-reward setup'
          ],
          validUntil: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(), // 3 hours from now
          timestamp: new Date(Date.now() - 2 * 60 * 1000).toISOString(), // 2 minutes ago
          metadata: {
            currentPrice: 51175,
            targetPrice: 51350,
            stopLoss: 51100,
            expectedMove: 175,
            ivRank: 55,
            deltaSuggestion: 0.50,
            thetaWarning: false
          }
        }
      ];

      setActiveSignals(sampleSignals);
    }
  }, [activeSignals.length, setActiveSignals]);
}