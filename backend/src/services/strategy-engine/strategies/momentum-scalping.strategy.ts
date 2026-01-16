import { MarketData, MarketRegime, OptionChainData } from '../../../shared/models/market.model';
import { StrategySetup, StrategyCondition } from '../../../shared/models/signal.model';
import { logger } from '../../../shared/utils/logger';

/**
 * Momentum Scalping Strategy
 * Targets quick 20+ point moves by detecting strong momentum shifts
 * Uses price action, volume, and volatility indicators
 */
export class MomentumScalpingStrategy {
  private readonly strategyName = 'Momentum Scalping';
  private priceHistory: number[] = [];
  private volumeHistory: number[] = [];
  private maxHistoryLength = 10;

  async analyze(
    marketData: MarketData,
    optionChain: Map<number, OptionChainData>,
    regime: MarketRegime
  ): Promise<StrategySetup> {
    // Update price and volume history
    this.updateHistory(marketData);

    const conditions = this.evaluateConditions(marketData, regime);
    const metConditions = conditions.filter(c => c.met);
    const confidence = this.calculateConfidence(conditions);
    const direction = this.determineDirection(marketData, conditions);

    logger.debug('Momentum Scalping analysis:', {
      metConditions: metConditions.length,
      totalConditions: conditions.length,
      confidence,
      direction,
      priceChange: this.getPriceChangePercentage(),
      volumeSpike: this.getVolumeSpike()
    });

    return {
      name: this.strategyName,
      detected: confidence > 0.7, // Higher threshold for scalping
      conditions,
      confidence,
      direction
    };
  }

  private updateHistory(marketData: MarketData): void {
    this.priceHistory.push(marketData.price);
    this.volumeHistory.push(marketData.volume);

    if (this.priceHistory.length > this.maxHistoryLength) {
      this.priceHistory.shift();
      this.volumeHistory.shift();
    }
  }

  private evaluateConditions(marketData: MarketData, regime: MarketRegime): StrategyCondition[] {
    const conditions: StrategyCondition[] = [];

    // 1. Strong price momentum (rapid price change)
    const priceChangePercent = this.getPriceChangePercentage();
    const strongMomentum = Math.abs(priceChangePercent) >= 0.15; // 0.15% rapid change
    conditions.push({
      name: 'Strong Price Momentum',
      met: strongMomentum,
      value: Math.abs(priceChangePercent),
      threshold: 0.15,
      weight: 0.3
    });

    // 2. Volume explosion (2x+ average volume)
    const volumeSpike = this.getVolumeSpike();
    const highVolume = volumeSpike >= 2.0;
    conditions.push({
      name: 'Volume Explosion',
      met: highVolume,
      value: volumeSpike,
      threshold: 2.0,
      weight: 0.25
    });

    // 3. Price breaking key levels (VWAP, EMA20)
    const vwapBreakout = this.isBreakingVWAP(marketData);
    conditions.push({
      name: 'VWAP Breakout',
      met: vwapBreakout,
      value: vwapBreakout ? 1 : 0,
      threshold: 1,
      weight: 0.2
    });

    // 4. ATR expansion (volatility spike)
    const atrExpansion = marketData.atr > 50; // High volatility
    conditions.push({
      name: 'High Volatility (ATR)',
      met: atrExpansion,
      value: marketData.atr,
      threshold: 50,
      weight: 0.15
    });

    // 5. EMA crossover (momentum confirmation)
    const emaCrossover = this.isEMACrossover(marketData);
    conditions.push({
      name: 'EMA Momentum',
      met: emaCrossover,
      value: emaCrossover ? 1 : 0,
      threshold: 1,
      weight: 0.1
    });

    return conditions;
  }

  private getPriceChangePercentage(): number {
    if (this.priceHistory.length < 2) return 0;

    const currentPrice = this.priceHistory[this.priceHistory.length - 1];
    const previousPrice = this.priceHistory[this.priceHistory.length - 2];

    return ((currentPrice - previousPrice) / previousPrice) * 100;
  }

  private getVolumeSpike(): number {
    if (this.volumeHistory.length < 3) return 1;

    const currentVolume = this.volumeHistory[this.volumeHistory.length - 1];
    const avgVolume = this.volumeHistory.slice(0, -1).reduce((sum, vol) => sum + vol, 0)
                      / (this.volumeHistory.length - 1);

    return avgVolume > 0 ? currentVolume / avgVolume : 1;
  }

  private isBreakingVWAP(marketData: MarketData): boolean {
    if (this.priceHistory.length < 2) return false;

    const currentPrice = marketData.price;
    const previousPrice = this.priceHistory[this.priceHistory.length - 2];
    const vwap = marketData.vwap;

    // Check if price is breaking through VWAP with momentum
    const wasBelow = previousPrice <= vwap;
    const isAbove = currentPrice > vwap;
    const wasAbove = previousPrice >= vwap;
    const isBelow = currentPrice < vwap;

    return (wasBelow && isAbove) || (wasAbove && isBelow);
  }

  private isEMACrossover(marketData: MarketData): boolean {
    // Strong momentum when price is significantly above/below EMA20
    const emaDistance = Math.abs(marketData.price - marketData.ema20) / marketData.ema20;
    return emaDistance > 0.002; // 0.2% distance from EMA20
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

    // Boost confidence for strong momentum combinations
    const priceChangeCond = conditions.find(c => c.name === 'Strong Price Momentum');
    const volumeCond = conditions.find(c => c.name === 'Volume Explosion');

    if (priceChangeCond?.met && volumeCond?.met) {
      weightedScore *= 1.2; // 20% confidence boost for strong momentum + volume
    }

    const baseConfidence = totalWeight > 0 ? weightedScore / totalWeight : 0;
    return Math.min(baseConfidence, 1.0); // Cap at 1.0
  }

  private determineDirection(
    marketData: MarketData,
    conditions: StrategyCondition[]
  ): 'CALL' | 'PUT' | undefined {
    const priceChange = this.getPriceChangePercentage();
    const vwapBreakout = conditions.find(c => c.name === 'VWAP Breakout')?.met;
    const strongMomentum = conditions.find(c => c.name === 'Strong Price Momentum')?.met;

    if (!strongMomentum) return undefined;

    // Bullish momentum conditions
    if (priceChange > 0.1 && marketData.price > marketData.vwap && marketData.price > marketData.ema20) {
      return 'CALL';
    }

    // Bearish momentum conditions
    if (priceChange < -0.1 && marketData.price < marketData.vwap && marketData.price < marketData.ema20) {
      return 'PUT';
    }

    // VWAP breakout direction
    if (vwapBreakout) {
      return priceChange > 0 ? 'CALL' : 'PUT';
    }

    return undefined;
  }

  // Reset history for new trading session
  public resetHistory(): void {
    this.priceHistory = [];
    this.volumeHistory = [];
  }
}