export interface MarketData {
  symbol: string;
  price: number;
  volume: number;
  timestamp: string;
  vwap: number;
  ema20: number;
  ema50: number;
  atr: number;
  candleRange: number;
}

export interface OptionChainData {
  strikePrice: number;
  callOI: number;
  putOI: number;
  callOIChange: number;
  putOIChange: number;
  callIV: number;
  putIV: number;
  callDelta: number;
  putDelta: number;
  callTheta: number;
  putTheta: number;
  callLTP: number;
  putLTP: number;
  timestamp: string;
}

export interface MarketRegime {
  type: 'TREND_MOMENTUM' | 'RANGE_LOW_VOLATILITY' | 'BREAKOUT_VOLATILITY_EXPANSION';
  confidence: number;
  indicators: {
    vwapSlope: number;
    emaSlope: number;
    atrTrend: number;
    distanceFromVwap: number;
    volumeRatio: number;
  };
  timestamp: string;
}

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
  validUntil: string;
  timestamp: string;
  metadata: {
    currentPrice: number;
    targetPrice?: number;
    stopLoss?: number;
    expectedMove: number;
    ivRank: number;
    deltaSuggestion: number;
    thetaWarning: boolean;
  };
}

export interface RiskWarning {
  type: 'HIGH_THETA' | 'LOW_VOLUME' | 'TIME_DECAY' | 'IV_CRUSH' | 'SMALL_CANDLE';
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  message: string;
  timestamp: string;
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