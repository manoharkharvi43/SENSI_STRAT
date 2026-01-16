import { MarketData, MarketRegime, OptionChainData } from '../../../shared/models/market.model';
import { StrategySetup, StrategyCondition } from '../../../shared/models/signal.model';
import { logger } from '../../../shared/utils/logger';

/**
 * Volume-Price Action Scalping Strategy
 * Detects sudden volume spikes with price confirmation for quick moves
 * Focuses on institutional flow and large order detection
 */
export class VolumePriceScalpingStrategy {
  private readonly strategyName = 'Volume-Price Scalping';
  private priceHistory: number[] = [];
  private volumeHistory: number[] = [];
  private vwapHistory: number[] = [];
  private maxHistoryLength = 8;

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

    logger.debug('Volume-Price Scalping analysis:', {
      metConditions: metConditions.length,
      totalConditions: conditions.length,
      confidence,
      direction,
      volumeRatio: this.getCurrentVolumeRatio(),
      priceVelocity: this.getPriceVelocity()
    });

    return {
      name: this.strategyName,
      detected: confidence > 0.65 && metConditions.length >= 3,
      conditions,
      confidence,
      direction
    };
  }

  private updateHistory(marketData: MarketData): void {
    this.priceHistory.push(marketData.price);
    this.volumeHistory.push(marketData.volume);
    this.vwapHistory.push(marketData.vwap);

    if (this.priceHistory.length > this.maxHistoryLength) {
      this.priceHistory.shift();
      this.volumeHistory.shift();
      this.vwapHistory.shift();
    }
  }

  private evaluateConditions(
    marketData: MarketData,
    regime: MarketRegime,
    optionChain: Map<number, OptionChainData>
  ): StrategyCondition[] {
    const conditions: StrategyCondition[] = [];

    // 1. Massive volume spike (3x+ normal)
    const volumeRatio = this.getCurrentVolumeRatio();
    const massiveVolume = volumeRatio >= 3.0;
    conditions.push({
      name: 'Massive Volume Spike',
      met: massiveVolume,
      value: volumeRatio,
      threshold: 3.0,
      weight: 0.35
    });

    // 2. Price velocity (rapid price movement)
    const priceVelocity = this.getPriceVelocity();
    const fastMove = Math.abs(priceVelocity) >= 0.2; // 0.2% per candle
    conditions.push({
      name: 'High Price Velocity',
      met: fastMove,
      value: Math.abs(priceVelocity),
      threshold: 0.2,
      weight: 0.25
    });

    // 3. Price breaking VWAP with volume
    const vwapBreakWithVolume = this.isVWAPBreakWithVolume(marketData);
    conditions.push({
      name: 'VWAP Break + Volume',
      met: vwapBreakWithVolume,
      value: vwapBreakWithVolume ? 1 : 0,
      threshold: 1,
      weight: 0.2
    });

    // 4. Option flow confirmation (if available)
    const optionFlow = this.analyzeOptionFlow(marketData, optionChain);
    conditions.push({
      name: 'Option Flow Alignment',
      met: optionFlow.aligned,
      value: optionFlow.strength,
      threshold: 0.6,
      weight: 0.1
    });

    // 5. Candle range expansion
    const rangeExpansion = marketData.candleRange > marketData.atr * 1.5;
    conditions.push({
      name: 'Range Expansion',
      met: rangeExpansion,
      value: marketData.candleRange / marketData.atr,
      threshold: 1.5,
      weight: 0.1
    });

    return conditions;
  }

  private getCurrentVolumeRatio(): number {
    if (this.volumeHistory.length < 4) return 1;

    const currentVolume = this.volumeHistory[this.volumeHistory.length - 1];
    const avgVolume = this.volumeHistory.slice(0, -1).reduce((sum, vol) => sum + vol, 0)
                      / (this.volumeHistory.length - 1);

    return avgVolume > 0 ? currentVolume / avgVolume : 1;
  }

  private getPriceVelocity(): number {
    if (this.priceHistory.length < 3) return 0;

    const currentPrice = this.priceHistory[this.priceHistory.length - 1];
    const previousPrice = this.priceHistory[this.priceHistory.length - 2];

    return ((currentPrice - previousPrice) / previousPrice) * 100;
  }

  private isVWAPBreakWithVolume(marketData: MarketData): boolean {
    if (this.priceHistory.length < 2 || this.volumeHistory.length < 2) return false;

    const currentPrice = marketData.price;
    const previousPrice = this.priceHistory[this.priceHistory.length - 2];
    const currentVwap = marketData.vwap;
    const volumeRatio = this.getCurrentVolumeRatio();

    // Check if breaking VWAP with significant volume
    const crossedVwap = (previousPrice <= currentVwap && currentPrice > currentVwap) ||
                       (previousPrice >= currentVwap && currentPrice < currentVwap);

    return crossedVwap && volumeRatio >= 2.0;
  }

  private analyzeOptionFlow(
    marketData: MarketData,
    optionChain: Map<number, OptionChainData>
  ): { aligned: boolean; strength: number } {
    if (optionChain.size === 0) return { aligned: false, strength: 0 };

    let callOIChange = 0;
    let putOIChange = 0;
    let totalOIChange = 0;

    // Find ATM and nearby strikes
    const atmStrike = this.findATMStrike(marketData.price, optionChain);

    for (let strike = atmStrike - 100; strike <= atmStrike + 100; strike += 50) {
      const optionData = optionChain.get(strike);
      if (optionData) {
        callOIChange += optionData.callOIChange;
        putOIChange += optionData.putOIChange;
        totalOIChange += Math.abs(optionData.callOIChange) + Math.abs(optionData.putOIChange);
      }
    }

    if (totalOIChange === 0) return { aligned: false, strength: 0 };

    const callDominance = callOIChange / totalOIChange;
    const putDominance = putOIChange / totalOIChange;

    const strength = Math.max(Math.abs(callDominance), Math.abs(putDominance));
    const aligned = strength > 0.6; // Strong directional flow

    return { aligned, strength };
  }

  private findATMStrike(price: number, optionChain: Map<number, OptionChainData>): number {
    let closest = 0;
    let minDiff = Infinity;

    for (const strike of optionChain.keys()) {
      const diff = Math.abs(price - strike);
      if (diff < minDiff) {
        minDiff = diff;
        closest = strike;
      }
    }

    return closest;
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

    // Special confidence boosts for strong combinations
    const volumeSpike = conditions.find(c => c.name === 'Massive Volume Spike')?.met;
    const priceVelocity = conditions.find(c => c.name === 'High Price Velocity')?.met;
    const vwapBreak = conditions.find(c => c.name === 'VWAP Break + Volume')?.met;

    let confidenceBoost = 1.0;

    // Volume + Price velocity combo
    if (volumeSpike && priceVelocity) {
      confidenceBoost *= 1.3;
    }

    // Triple confirmation
    if (volumeSpike && priceVelocity && vwapBreak) {
      confidenceBoost *= 1.5;
    }

    const baseConfidence = totalWeight > 0 ? weightedScore / totalWeight : 0;
    return Math.min(baseConfidence * confidenceBoost, 1.0);
  }

  private determineDirection(
    marketData: MarketData,
    conditions: StrategyCondition[]
  ): 'CALL' | 'PUT' | undefined {
    const priceVelocity = this.getPriceVelocity();
    const volumeSpike = conditions.find(c => c.name === 'Massive Volume Spike')?.met;

    if (!volumeSpike) return undefined;

    // Strong directional moves with volume
    if (priceVelocity > 0.15) {
      // Bullish: Price above VWAP, moving up with volume
      if (marketData.price > marketData.vwap && marketData.price > marketData.ema20) {
        return 'CALL';
      }
    } else if (priceVelocity < -0.15) {
      // Bearish: Price below VWAP, moving down with volume
      if (marketData.price < marketData.vwap && marketData.price < marketData.ema20) {
        return 'PUT';
      }
    }

    // VWAP-based direction for moderate moves
    if (Math.abs(priceVelocity) > 0.1) {
      if (marketData.price > marketData.vwap) {
        return 'CALL';
      } else {
        return 'PUT';
      }
    }

    return undefined;
  }

  public resetHistory(): void {
    this.priceHistory = [];
    this.volumeHistory = [];
    this.vwapHistory = [];
  }
}