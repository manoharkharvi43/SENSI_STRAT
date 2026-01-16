import { MarketData, MarketRegime } from '../../../shared/models/market.model';
import { logger } from '../../../shared/utils/logger';

export class MarketRegimeClassifier {
  private priceHistory: number[] = [];
  private volumeHistory: number[] = [];
  private atrHistory: number[] = [];
  private readonly maxHistoryLength = 50;

  classifyMarketRegime(marketData: MarketData): MarketRegime {
    this.updateHistory(marketData);

    const indicators = this.calculateIndicators(marketData);
    const regime = this.determineRegime(indicators);

    logger.debug('Market regime classified:', {
      type: regime.type,
      confidence: regime.confidence
    });

    return {
      type: regime.type,
      confidence: regime.confidence,
      indicators,
      timestamp: new Date()
    };
  }

  private updateHistory(marketData: MarketData): void {
    this.priceHistory.push(marketData.price);
    this.volumeHistory.push(marketData.volume);
    this.atrHistory.push(marketData.atr);

    if (this.priceHistory.length > this.maxHistoryLength) {
      this.priceHistory.shift();
      this.volumeHistory.shift();
      this.atrHistory.shift();
    }
  }

  private calculateIndicators(marketData: MarketData): MarketRegime['indicators'] {
    const vwapSlope = this.calculateVwapSlope(marketData);
    const emaSlope = this.calculateEmaSlope(marketData);
    const atrTrend = this.calculateAtrTrend();
    const distanceFromVwap = this.calculateDistanceFromVwap(marketData);
    const volumeRatio = this.calculateVolumeRatio(marketData);

    return {
      vwapSlope,
      emaSlope,
      atrTrend,
      distanceFromVwap,
      volumeRatio
    };
  }

  private calculateVwapSlope(marketData: MarketData): number {
    if (this.priceHistory.length < 10) return 0;

    const vwapHistory = this.priceHistory.slice(-10);
    const slope = this.calculateLinearRegression(vwapHistory);

    return slope / marketData.vwap * 100;
  }

  private calculateEmaSlope(marketData: MarketData): number {
    const emaDiff = marketData.ema20 - marketData.ema50;
    const slopePct = (emaDiff / marketData.ema50) * 100;

    return slopePct;
  }

  private calculateAtrTrend(): number {
    if (this.atrHistory.length < 10) return 0;

    const recentAtr = this.atrHistory.slice(-5).reduce((a, b) => a + b) / 5;
    const olderAtr = this.atrHistory.slice(-10, -5).reduce((a, b) => a + b) / 5;

    return ((recentAtr - olderAtr) / olderAtr) * 100;
  }

  private calculateDistanceFromVwap(marketData: MarketData): number {
    const distance = ((marketData.price - marketData.vwap) / marketData.vwap) * 100;
    return Math.abs(distance);
  }

  private calculateVolumeRatio(marketData: MarketData): number {
    if (this.volumeHistory.length < 10) return 1;

    const avgVolume = this.volumeHistory.slice(-10).reduce((a, b) => a + b) / 10;
    return marketData.volume / avgVolume;
  }

  private calculateLinearRegression(values: number[]): number {
    const n = values.length;
    const x = Array.from({ length: n }, (_, i) => i);

    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = values.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((acc, xi, i) => acc + xi * values[i], 0);
    const sumXX = x.reduce((acc, xi) => acc + xi * xi, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    return slope;
  }

  private determineRegime(indicators: MarketRegime['indicators']): {
    type: MarketRegime['type'];
    confidence: number;
  } {
    const scores = {
      trend: 0,
      range: 0,
      breakout: 0
    };

    if (Math.abs(indicators.emaSlope) > 0.5 && Math.abs(indicators.vwapSlope) > 0.3) {
      scores.trend += 30;
    }

    if (indicators.volumeRatio > 1.5) {
      scores.trend += 20;
      scores.breakout += 25;
    }

    if (indicators.distanceFromVwap < 0.2 && indicators.atrTrend < 5) {
      scores.range += 40;
    }

    if (indicators.atrTrend > 15 && indicators.volumeRatio > 2) {
      scores.breakout += 35;
    }

    if (indicators.distanceFromVwap > 0.5) {
      scores.breakout += 20;
    }

    if (indicators.atrTrend < -10) {
      scores.range += 25;
    }

    const maxScore = Math.max(scores.trend, scores.range, scores.breakout);
    const confidence = Math.min(maxScore / 50, 1);

    let regimeType: MarketRegime['type'];
    if (scores.trend === maxScore) {
      regimeType = 'TREND_MOMENTUM';
    } else if (scores.breakout === maxScore) {
      regimeType = 'BREAKOUT_VOLATILITY_EXPANSION';
    } else {
      regimeType = 'RANGE_LOW_VOLATILITY';
    }

    return {
      type: regimeType,
      confidence: Math.round(confidence * 100) / 100
    };
  }

  reset(): void {
    this.priceHistory = [];
    this.volumeHistory = [];
    this.atrHistory = [];
  }
}