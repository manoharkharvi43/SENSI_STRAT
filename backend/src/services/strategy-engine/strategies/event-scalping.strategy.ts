import { MarketData, MarketRegime, OptionChainData } from '../../../shared/models/market.model';
import { StrategySetup, StrategyCondition } from '../../../shared/models/signal.model';
import { logger } from '../../../shared/utils/logger';

/**
 * Event-Driven Scalping Strategy
 * Captures quick moves during market events, news, or unusual activity
 * Focuses on immediate post-event momentum for quick 20+ point scalps
 */
export class EventScalpingStrategy {
  private readonly strategyName = 'Event-Driven Scalping';
  private priceHistory: number[] = [];
  private volumeHistory: number[] = [];
  private volatilityHistory: number[] = [];
  private maxHistoryLength = 6; // Shorter for event detection

  async analyze(
    marketData: MarketData,
    optionChain: Map<number, OptionChainData>,
    regime: MarketRegime
  ): Promise<StrategySetup> {
    this.updateHistory(marketData);

    const conditions = this.evaluateConditions(marketData, regime, optionChain);
    const metConditions = conditions.filter(c => c.met);
    const confidence = this.calculateConfidence(conditions);
    const direction = this.determineDirection(marketData, conditions);

    logger.debug('Event-Driven Scalping analysis:', {
      metConditions: metConditions.length,
      totalConditions: conditions.length,
      confidence,
      direction,
      eventScore: this.getEventScore(marketData),
      volatilitySpike: this.getVolatilitySpike()
    });

    return {
      name: this.strategyName,
      detected: confidence > 0.7 && metConditions.length >= 3,
      conditions,
      confidence,
      direction
    };
  }

  private updateHistory(marketData: MarketData): void {
    this.priceHistory.push(marketData.price);
    this.volumeHistory.push(marketData.volume);
    this.volatilityHistory.push(marketData.atr);

    if (this.priceHistory.length > this.maxHistoryLength) {
      this.priceHistory.shift();
      this.volumeHistory.shift();
      this.volatilityHistory.shift();
    }
  }

  private evaluateConditions(
    marketData: MarketData,
    regime: MarketRegime,
    optionChain: Map<number, OptionChainData>
  ): StrategyCondition[] {
    const conditions: StrategyCondition[] = [];

    // 1. Sudden volatility explosion
    const volatilitySpike = this.getVolatilitySpike();
    const volExplosion = volatilitySpike >= 2.0;
    conditions.push({
      name: 'Volatility Explosion',
      met: volExplosion,
      value: volatilitySpike,
      threshold: 2.0,
      weight: 0.3
    });

    // 2. Abnormal volume surge (4x+ normal)
    const volumeSurge = this.getVolumeSurge();
    const abnormalVolume = volumeSurge >= 4.0;
    conditions.push({
      name: 'Abnormal Volume Surge',
      met: abnormalVolume,
      value: volumeSurge,
      threshold: 4.0,
      weight: 0.25
    });

    // 3. Rapid price gap/jump
    const priceGap = this.getPriceGap();
    const significantGap = Math.abs(priceGap) >= 0.3; // 0.3% gap
    conditions.push({
      name: 'Significant Price Gap',
      met: significantGap,
      value: Math.abs(priceGap),
      threshold: 0.3,
      weight: 0.2
    });

    // 4. Option IV spike (if available)
    const ivSpike = this.detectIVSpike(optionChain);
    conditions.push({
      name: 'Options IV Spike',
      met: ivSpike.detected,
      value: ivSpike.magnitude,
      threshold: 0.15,
      weight: 0.15
    });

    // 5. Multiple timeframe alignment
    const mtfAlignment = this.checkMultiTimeframeAlignment(marketData);
    conditions.push({
      name: 'Multi-Timeframe Alignment',
      met: mtfAlignment,
      value: mtfAlignment ? 1 : 0,
      threshold: 1,
      weight: 0.1
    });

    return conditions;
  }

  private getVolatilitySpike(): number {
    if (this.volatilityHistory.length < 3) return 1;

    const currentVol = this.volatilityHistory[this.volatilityHistory.length - 1];
    const avgVol = this.volatilityHistory.slice(0, -1).reduce((sum, vol) => sum + vol, 0)
                   / (this.volatilityHistory.length - 1);

    return avgVol > 0 ? currentVol / avgVol : 1;
  }

  private getVolumeSurge(): number {
    if (this.volumeHistory.length < 3) return 1;

    const currentVolume = this.volumeHistory[this.volumeHistory.length - 1];
    const avgVolume = this.volumeHistory.slice(0, -1).reduce((sum, vol) => sum + vol, 0)
                      / (this.volumeHistory.length - 1);

    return avgVolume > 0 ? currentVolume / avgVolume : 1;
  }

  private getPriceGap(): number {
    if (this.priceHistory.length < 2) return 0;

    const currentPrice = this.priceHistory[this.priceHistory.length - 1];
    const previousPrice = this.priceHistory[this.priceHistory.length - 2];

    return ((currentPrice - previousPrice) / previousPrice) * 100;
  }

  private detectIVSpike(optionChain: Map<number, OptionChainData>): { detected: boolean; magnitude: number } {
    if (optionChain.size === 0) return { detected: false, magnitude: 0 };

    let totalIV = 0;
    let count = 0;

    // Check ATM options for IV spike
    for (const [strike, data] of optionChain) {
      if (data.callIV && data.putIV) {
        totalIV += (data.callIV + data.putIV) / 2;
        count++;
      }
    }

    if (count === 0) return { detected: false, magnitude: 0 };

    const avgIV = totalIV / count;
    const normalIV = 20; // Baseline IV expectation

    const ivSpike = (avgIV - normalIV) / normalIV;
    return {
      detected: ivSpike > 0.15, // 15% IV increase
      magnitude: ivSpike
    };
  }

  private checkMultiTimeframeAlignment(marketData: MarketData): boolean {
    // Simple alignment check: price vs EMAs
    const shortTrend = marketData.price > marketData.ema20;
    const longTrend = marketData.ema20 > marketData.ema50;

    // Both trending in same direction or strong short-term momentum
    return (shortTrend && longTrend) || (!shortTrend && !longTrend) ||
           Math.abs(marketData.price - marketData.ema20) / marketData.ema20 > 0.004;
  }

  private getEventScore(marketData: MarketData): number {
    // Composite score for event detection
    const volatilitySpike = this.getVolatilitySpike();
    const volumeSurge = this.getVolumeSurge();
    const priceGap = Math.abs(this.getPriceGap());

    return (volatilitySpike + volumeSurge + priceGap * 10) / 3;
  }

  private calculateConfidence(conditions: StrategyCondition[]): number {
    let weightedScore = 0;
    let totalWeight = 0;

    conditions.forEach(condition => {
      totalWeight += condition.weight;
      if (condition.met) {
        weightedScore += condition.weight;
      }
    });

    // Special confidence boosts for event combinations
    const volExplosion = conditions.find(c => c.name === 'Volatility Explosion')?.met;
    const volumeSurge = conditions.find(c => c.name === 'Abnormal Volume Surge')?.met;
    const priceGap = conditions.find(c => c.name === 'Significant Price Gap')?.met;

    let confidenceBoost = 1.0;

    // Event trifecta: Vol + Volume + Price gap
    if (volExplosion && volumeSurge && priceGap) {
      confidenceBoost = 1.6; // 60% boost for perfect event setup
    } else if (volExplosion && volumeSurge) {
      confidenceBoost = 1.3; // 30% boost for strong vol+volume
    } else if (volExplosion && priceGap) {
      confidenceBoost = 1.25; // 25% boost for vol+gap
    }

    const baseConfidence = totalWeight > 0 ? weightedScore / totalWeight : 0;
    return Math.min(baseConfidence * confidenceBoost, 1.0);
  }

  private determineDirection(
    marketData: MarketData,
    conditions: StrategyCondition[]
  ): 'CALL' | 'PUT' | undefined {
    const priceGap = this.getPriceGap();
    const volExplosion = conditions.find(c => c.name === 'Volatility Explosion')?.met;
    const volumeSurge = conditions.find(c => c.name === 'Abnormal Volume Surge')?.met;

    if (!volExplosion && !volumeSurge) return undefined;

    // Strong directional event moves
    if (Math.abs(priceGap) >= 0.3) {
      if (priceGap > 0 && marketData.price > marketData.vwap) {
        return 'CALL'; // Bullish gap continuation
      } else if (priceGap < 0 && marketData.price < marketData.vwap) {
        return 'PUT'; // Bearish gap continuation
      }
    }

    // Volume-based direction (follow the institutional flow)
    if (volumeSurge) {
      // If price is above VWAP with volume surge, likely bullish
      if (marketData.price > marketData.vwap && marketData.price > marketData.ema20) {
        return 'CALL';
      }
      // If price is below VWAP with volume surge, likely bearish
      else if (marketData.price < marketData.vwap && marketData.price < marketData.ema20) {
        return 'PUT';
      }
    }

    // Volatility-based direction (momentum continuation)
    if (volExplosion) {
      const recentMove = this.getPriceGap();
      if (Math.abs(recentMove) > 0.1) {
        return recentMove > 0 ? 'CALL' : 'PUT';
      }
    }

    return undefined;
  }

  public resetHistory(): void {
    this.priceHistory = [];
    this.volumeHistory = [];
    this.volatilityHistory = [];
  }
}