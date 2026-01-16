import { MarketData, MarketRegime, OptionChainData } from '../../../shared/models/market.model';
import { StrategySetup, StrategyCondition } from '../../../shared/models/signal.model';
import { logger } from '../../../shared/utils/logger';

export class VwapPullbackStrategy {
  private readonly strategyName = 'VWAP Pullback Continuation';

  async analyze(
    marketData: MarketData,
    optionChain: Map<number, OptionChainData>,
    regime: MarketRegime
  ): Promise<StrategySetup> {
    const conditions = this.evaluateConditions(marketData, regime);
    const metConditions = conditions.filter(c => c.met);
    const confidence = this.calculateConfidence(conditions);
    const direction = this.determineDirection(marketData, conditions);

    logger.debug('VWAP Pullback analysis:', {
      metConditions: metConditions.length,
      totalConditions: conditions.length,
      confidence,
      direction
    });

    return {
      name: this.strategyName,
      detected: confidence > 0.5,
      conditions,
      confidence,
      direction
    };
  }

  private evaluateConditions(marketData: MarketData, regime: MarketRegime): StrategyCondition[] {
    const conditions: StrategyCondition[] = [];

    const vwapDistance = ((marketData.price - marketData.vwap) / marketData.vwap) * 100;
    conditions.push({
      name: 'Price near VWAP (pullback)',
      met: Math.abs(vwapDistance) <= 0.3,
      value: Math.abs(vwapDistance),
      threshold: 0.3,
      weight: 0.25
    });

    const emaAlignment = marketData.ema20 > marketData.ema50;
    conditions.push({
      name: 'EMA Alignment (20 > 50)',
      met: emaAlignment,
      value: emaAlignment ? 1 : 0,
      threshold: 1,
      weight: 0.2
    });

    const priceAboveEma20 = marketData.price > marketData.ema20;
    conditions.push({
      name: 'Price above EMA20',
      met: priceAboveEma20,
      value: priceAboveEma20 ? 1 : 0,
      threshold: 1,
      weight: 0.15
    });

    const volumeRatio = regime.indicators.volumeRatio;
    conditions.push({
      name: 'Volume confirmation',
      met: volumeRatio > 1.2,
      value: volumeRatio,
      threshold: 1.2,
      weight: 0.2
    });

    const vwapSlope = regime.indicators.vwapSlope;
    conditions.push({
      name: 'VWAP trending',
      met: Math.abs(vwapSlope) > 0.1,
      value: Math.abs(vwapSlope),
      threshold: 0.1,
      weight: 0.2
    });

    return conditions;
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

    return totalWeight > 0 ? weightedScore / totalWeight : 0;
  }

  private determineDirection(
    marketData: MarketData,
    conditions: StrategyCondition[]
  ): 'CALL' | 'PUT' | undefined {
    const vwapDistance = marketData.price - marketData.vwap;
    const emaAlignment = marketData.ema20 > marketData.ema50;

    if (vwapDistance > 0 && emaAlignment) {
      return 'CALL';
    } else if (vwapDistance < 0 && !emaAlignment) {
      return 'PUT';
    }

    return undefined;
  }
}