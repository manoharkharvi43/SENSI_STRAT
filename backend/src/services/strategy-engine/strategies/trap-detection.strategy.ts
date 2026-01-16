import { MarketData, MarketRegime, OptionChainData } from '../../../shared/models/market.model';
import { StrategySetup, StrategyCondition } from '../../../shared/models/signal.model';
import { logger } from '../../../shared/utils/logger';

export class TrapDetectionStrategy {
  private readonly strategyName = 'Trap Detection (Fake Breakout)';

  async analyze(
    marketData: MarketData,
    optionChain: Map<number, OptionChainData>,
    regime: MarketRegime
  ): Promise<StrategySetup> {
    const conditions = this.evaluateConditions(marketData, optionChain, regime);
    const confidence = this.calculateConfidence(conditions);
    const direction = this.determineDirection(marketData, optionChain, conditions);

    logger.debug('Trap Detection analysis:', {
      metConditions: conditions.filter(c => c.met).length,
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

  private evaluateConditions(
    marketData: MarketData,
    optionChain: Map<number, OptionChainData>,
    regime: MarketRegime
  ): StrategyCondition[] {
    const conditions: StrategyCondition[] = [];

    const volumeMismatch = this.checkVolumeMismatch(regime);
    conditions.push({
      name: 'Volume mismatch detected',
      met: volumeMismatch.detected,
      value: volumeMismatch.severity,
      threshold: 0.6,
      weight: 0.3
    });

    const oiMismatch = this.checkOIMismatch(marketData, optionChain);
    conditions.push({
      name: 'OI vs price movement mismatch',
      met: oiMismatch.detected,
      value: oiMismatch.strength,
      threshold: 0.6,
      weight: 0.35
    });

    const quickReversal = this.checkQuickReversal(marketData, regime);
    conditions.push({
      name: 'Quick reversal pattern',
      met: quickReversal.detected,
      value: quickReversal.strength,
      threshold: 0.7,
      weight: 0.2
    });

    const weakMomentum = regime.indicators.vwapSlope;
    conditions.push({
      name: 'Weak follow-through momentum',
      met: Math.abs(weakMomentum) < 0.15,
      value: 1 - Math.abs(weakMomentum),
      threshold: 0.85,
      weight: 0.15
    });

    return conditions;
  }

  private checkVolumeMismatch(regime: MarketRegime): { detected: boolean; severity: number } {
    const volumeRatio = regime.indicators.volumeRatio;
    const atrTrend = regime.indicators.atrTrend;

    if (atrTrend > 15 && volumeRatio < 1.2) {
      const mismatchSeverity = (15 - atrTrend + (1.2 - volumeRatio)) / 15;
      return {
        detected: true,
        severity: Math.max(0, Math.min(1, mismatchSeverity))
      };
    }

    return { detected: false, severity: 0 };
  }

  private checkOIMismatch(
    marketData: MarketData,
    optionChain: Map<number, OptionChainData>
  ): { detected: boolean; strength: number } {
    const atmStrike = Math.round(marketData.price / 50) * 50;
    const atmOption = optionChain.get(atmStrike);

    if (!atmOption) {
      return { detected: false, strength: 0 };
    }

    const priceDirection = marketData.price > atmStrike ? 'up' : 'down';
    const callOIChange = atmOption.callOIChange;
    const putOIChange = atmOption.putOIChange;

    let mismatchStrength = 0;

    if (priceDirection === 'up' && callOIChange > 0 && putOIChange < 0) {
      mismatchStrength = Math.abs(callOIChange) / (Math.abs(callOIChange) + Math.abs(putOIChange));
    } else if (priceDirection === 'down' && putOIChange > 0 && callOIChange < 0) {
      mismatchStrength = Math.abs(putOIChange) / (Math.abs(callOIChange) + Math.abs(putOIChange));
    }

    return {
      detected: mismatchStrength > 0.6,
      strength: mismatchStrength
    };
  }

  private checkQuickReversal(
    marketData: MarketData,
    regime: MarketRegime
  ): { detected: boolean; strength: number } {
    const distanceFromVwap = regime.indicators.distanceFromVwap;
    const vwapSlope = regime.indicators.vwapSlope;

    if (distanceFromVwap > 0.3 && Math.abs(vwapSlope) < 0.1) {
      const reversalStrength = distanceFromVwap / 0.5;
      return {
        detected: true,
        strength: Math.min(1, reversalStrength)
      };
    }

    return { detected: false, strength: 0 };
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
    optionChain: Map<number, OptionChainData>,
    conditions: StrategyCondition[]
  ): 'CALL' | 'PUT' | undefined {
    const volumeMismatch = conditions.find(c => c.name === 'Volume mismatch detected');
    const oiMismatch = conditions.find(c => c.name === 'OI vs price movement mismatch');

    if (!volumeMismatch?.met && !oiMismatch?.met) {
      return undefined;
    }

    const atmStrike = Math.round(marketData.price / 50) * 50;

    if (marketData.price > atmStrike) {
      return 'PUT';
    } else if (marketData.price < atmStrike) {
      return 'CALL';
    }

    return undefined;
  }
}