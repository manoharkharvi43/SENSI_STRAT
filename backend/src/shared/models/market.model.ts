export interface MarketData {
  symbol: string;
  price: number;
  volume: number;
  timestamp: Date;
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
  timestamp: Date;
}

export interface VolumeProfile {
  price: number;
  volume: number;
  percentage: number;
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
  timestamp: Date;
}

export interface SupportResistance {
  level: number;
  type: 'SUPPORT' | 'RESISTANCE';
  strength: number;
  source: 'OI' | 'PRICE_ACTION' | 'VOLUME';
  timestamp: Date;
}