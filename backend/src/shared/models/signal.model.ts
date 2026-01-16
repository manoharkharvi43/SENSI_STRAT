export interface TradingSignal {
  id: string;
  symbol: string;
  strategy: string;
  marketRegime: string;
  direction: 'CALL' | 'PUT';
  entryZone: {
    min: number;
    max: number;
  };
  strikeType: 'ATM' | 'ITM_1' | 'ITM_2' | 'OTM_1' | 'OTM_2';
  confidence: 'A' | 'B' | 'C';
  riskLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  reasoning: string[];
  validUntil: Date;
  timestamp: Date;
  metadata: {
    currentPrice: number;
    targetPrice?: number;
    stopLoss?: number;
    expectedMove: number;
    ivRank: number;
    deltaSuggestion: string;
    thetaWarning: string;
  };
}

export interface StrategySetup {
  name: string;
  detected: boolean;
  conditions: StrategyCondition[];
  confidence: number;
  direction?: 'CALL' | 'PUT';
}

export interface StrategyCondition {
  name: string;
  met: boolean;
  value: number;
  threshold: number;
  weight: number;
}

export interface SignalScore {
  trendAlignment: number;
  volumeConfirmation: number;
  oiConfirmation: number;
  volatilityCondition: number;
  overall: number;
  grade: 'A' | 'B' | 'C';
}

export interface RiskWarning {
  type: 'HIGH_THETA' | 'LOW_VOLUME' | 'TIME_DECAY' | 'IV_CRUSH' | 'SMALL_CANDLE';
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  message: string;
  timestamp: Date;
}