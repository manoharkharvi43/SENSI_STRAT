import { MarketData, MarketRegime, OptionChainData } from '../../../shared/models/market.model';
import { StrategySetup, StrategyCondition } from '../../../shared/models/signal.model';
import { logger } from '../../../shared/utils/logger';

/**
 * Mean Reversion Scalping Strategy
 * Targets quick reversals when price moves too far from key levels
 * Specializes in catching oversold/overbought bounces for 20+ point scalps
 */
export class MeanReversionScalpingStrategy {
  private readonly strategyName = 'Mean Reversion Scalping';
  private priceHistory: number[] = [];
  private rsiHistory: number[] = [];
  private maxHistoryLength = 14;

  async analyze(
    marketData: MarketData,
    optionChain: Map<number, OptionChainData>,
    regime: MarketRegime
  ): Promise<StrategySetup> {
    this.updateHistory(marketData);

    const conditions = this.evaluateConditions(marketData, regime);
    const metConditions = conditions.filter(c => c.met);
    const confidence = this.calculateConfidence(conditions);
    const direction = this.determineDirection(marketData, conditions);

    logger.debug('Mean Reversion Scalping analysis:', {
      metConditions: metConditions.length,
      totalConditions: conditions.length,
      confidence,
      direction,
      rsi: this.getCurrentRSI(),
      vwapDeviation: this.getVWAPDeviation(marketData)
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

    // Calculate RSI
    if (this.priceHistory.length >= 2) {
      const rsi = this.calculateRSI();
      this.rsiHistory.push(rsi);
    }

    if (this.priceHistory.length > this.maxHistoryLength) {
      this.priceHistory.shift();
    }
    if (this.rsiHistory.length > this.maxHistoryLength - 1) {
      this.rsiHistory.shift();
    }
  }

  private evaluateConditions(marketData: MarketData, regime: MarketRegime): StrategyCondition[] {
    const conditions: StrategyCondition[] = [];

    // 1. RSI Extreme Levels (Oversold/Overbought)
    const rsi = this.getCurrentRSI();
    const rsiExtreme = rsi <= 25 || rsi >= 75;
    conditions.push({
      name: 'RSI Extreme Levels',
      met: rsiExtreme,
      value: rsi <= 30 ? 30 - rsi : rsi >= 70 ? rsi - 70 : 0,
      threshold: 5,
      weight: 0.3
    });

    // 2. Extreme VWAP Deviation
    const vwapDeviation = this.getVWAPDeviation(marketData);
    const extremeDeviation = Math.abs(vwapDeviation) >= 0.4; // 0.4% deviation
    conditions.push({
      name: 'Extreme VWAP Deviation',
      met: extremeDeviation,
      value: Math.abs(vwapDeviation),
      threshold: 0.4,
      weight: 0.25
    });

    // 3. Price extension from EMA20
    const emaDeviation = this.getEMADeviation(marketData);
    const priceExtended = Math.abs(emaDeviation) >= 0.5; // 0.5% from EMA20
    conditions.push({
      name: 'Price Extended from EMA20',
      met: priceExtended,
      value: Math.abs(emaDeviation),
      threshold: 0.5,
      weight: 0.2
    });

    // 4. Volume confirmation (but not too high - mean reversion)
    const volumeRatio = regime.indicators.volumeRatio;
    const normalVolume = volumeRatio >= 1.0 && volumeRatio <= 2.5;
    conditions.push({
      name: 'Normal Volume Range',
      met: normalVolume,
      value: volumeRatio,
      threshold: 1.0,
      weight: 0.15
    });

    // 5. Volatility contraction after expansion
    const volatilityMean = this.isVolatilityMeanReversion(marketData);
    conditions.push({
      name: 'Volatility Mean Reversion',
      met: volatilityMean,
      value: volatilityMean ? 1 : 0,
      threshold: 1,
      weight: 0.1
    });

    return conditions;
  }

  private calculateRSI(): number {
    if (this.priceHistory.length < 14) return 50; // Default neutral RSI

    const gains: number[] = [];
    const losses: number[] = [];

    for (let i = 1; i < this.priceHistory.length; i++) {
      const change = this.priceHistory[i] - this.priceHistory[i - 1];
      if (change > 0) {
        gains.push(change);
        losses.push(0);
      } else {
        gains.push(0);
        losses.push(Math.abs(change));
      }
    }

    const avgGain = gains.reduce((sum, gain) => sum + gain, 0) / gains.length;
    const avgLoss = losses.reduce((sum, loss) => sum + loss, 0) / losses.length;

    if (avgLoss === 0) return 100;

    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  }

  private getCurrentRSI(): number {
    return this.rsiHistory.length > 0 ? this.rsiHistory[this.rsiHistory.length - 1] : 50;
  }

  private getVWAPDeviation(marketData: MarketData): number {
    return ((marketData.price - marketData.vwap) / marketData.vwap) * 100;
  }

  private getEMADeviation(marketData: MarketData): number {
    return ((marketData.price - marketData.ema20) / marketData.ema20) * 100;
  }

  private isVolatilityMeanReversion(marketData: MarketData): boolean {
    // Check if volatility (ATR) is normalizing after a spike
    if (this.priceHistory.length < 5) return false;

    // Simple volatility check - if ATR is moderate, it's good for mean reversion
    return marketData.atr < 80 && marketData.atr > 30;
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

    // Special confidence boosts for strong mean reversion setups
    const rsiExtreme = conditions.find(c => c.name === 'RSI Extreme Levels')?.met;
    const vwapExtreme = conditions.find(c => c.name === 'Extreme VWAP Deviation')?.met;
    const emaExtreme = conditions.find(c => c.name === 'Price Extended from EMA20')?.met;

    let confidenceBoost = 1.0;

    // Multiple extreme conditions = higher confidence
    const extremeCount = [rsiExtreme, vwapExtreme, emaExtreme].filter(Boolean).length;
    if (extremeCount >= 2) {
      confidenceBoost = 1.4;
    } else if (extremeCount >= 1) {
      confidenceBoost = 1.2;
    }

    const baseConfidence = totalWeight > 0 ? weightedScore / totalWeight : 0;
    return Math.min(baseConfidence * confidenceBoost, 1.0);
  }

  private determineDirection(
    marketData: MarketData,
    conditions: StrategyCondition[]
  ): 'CALL' | 'PUT' | undefined {
    const rsi = this.getCurrentRSI();
    const vwapDeviation = this.getVWAPDeviation(marketData);
    const emaDeviation = this.getEMADeviation(marketData);

    const rsiExtreme = conditions.find(c => c.name === 'RSI Extreme Levels')?.met;
    if (!rsiExtreme) return undefined;

    // Oversold conditions - expect bounce (CALL)
    if (rsi <= 25 && vwapDeviation < -0.3 && emaDeviation < -0.4) {
      return 'CALL';
    }

    // Overbought conditions - expect pullback (PUT)
    if (rsi >= 75 && vwapDeviation > 0.3 && emaDeviation > 0.4) {
      return 'PUT';
    }

    // Moderate oversold/overbought with VWAP/EMA confirmation
    if (rsi <= 30 && (vwapDeviation < -0.2 || emaDeviation < -0.3)) {
      return 'CALL';
    }

    if (rsi >= 70 && (vwapDeviation > 0.2 || emaDeviation > 0.3)) {
      return 'PUT';
    }

    return undefined;
  }

  public resetHistory(): void {
    this.priceHistory = [];
    this.rsiHistory = [];
  }
}