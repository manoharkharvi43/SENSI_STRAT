import { MarketData, MarketRegime, OptionChainData } from '../../../shared/models/market.model';
import { StrategySetup, StrategyCondition } from '../../../shared/models/signal.model';
import { logger } from '../../../shared/utils/logger';

export class BreakoutStrategy {
  private readonly strategyName = 'Support/Resistance Breakout';

  async analyze(
    marketData: MarketData,
    optionChain: Map<number, OptionChainData>,
    regime: MarketRegime
  ): Promise<StrategySetup> {
    const conditions = this.evaluateConditions(marketData, optionChain, regime);
    const confidence = this.calculateConfidence(conditions);
    const direction = this.determineDirection(marketData, optionChain);

    logger.debug('Breakout analysis:', {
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

    const volumeRatio = regime.indicators.volumeRatio;
    conditions.push({
      name: 'High volume confirmation',
      met: volumeRatio > 1.5,
      value: volumeRatio,
      threshold: 1.5,
      weight: 0.3
    });

    const atrExpansion = regime.indicators.atrTrend;
    conditions.push({
      name: 'ATR expansion',
      met: atrExpansion > 10,
      value: atrExpansion,
      threshold: 10,
      weight: 0.25
    });

    const oiConfirmation = this.checkOIConfirmation(marketData, optionChain);
    conditions.push({
      name: 'OI unwinding confirmation',
      met: oiConfirmation.confirmed,
      value: oiConfirmation.strength,
      threshold: 0.6,
      weight: 0.25
    });

    const candleSize = marketData.candleRange / marketData.atr;
    conditions.push({
      name: 'Strong candle formation',
      met: candleSize > 0.7,
      value: candleSize,
      threshold: 0.7,
      weight: 0.2
    });

    return conditions;
  }

  private checkOIConfirmation(
    marketData: MarketData,
    optionChain: Map<number, OptionChainData>
  ): { confirmed: boolean; strength: number } {
    const atmStrike = Math.round(marketData.price / 50) * 50;
    const atmOption = optionChain.get(atmStrike);

    if (!atmOption) {
      return { confirmed: false, strength: 0 };
    }

    const callOIChange = atmOption.callOIChange;
    const putOIChange = atmOption.putOIChange;

    const totalOIChange = Math.abs(callOIChange) + Math.abs(putOIChange);
    if (totalOIChange === 0) {
      return { confirmed: false, strength: 0 };
    }

    const oiUnwindingStrength = Math.max(
      Math.abs(callOIChange),
      Math.abs(putOIChange)
    ) / totalOIChange;

    return {
      confirmed: oiUnwindingStrength > 0.6,
      strength: oiUnwindingStrength
    };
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
    optionChain: Map<number, OptionChainData>
  ): 'CALL' | 'PUT' | undefined {
    const atmStrike = Math.round(marketData.price / 50) * 50;
    const resistanceLevel = this.findResistanceLevel(atmStrike, optionChain);
    const supportLevel = this.findSupportLevel(atmStrike, optionChain);

    if (marketData.price > resistanceLevel * 1.002) {
      return 'CALL';
    } else if (marketData.price < supportLevel * 0.998) {
      return 'PUT';
    }

    return undefined;
  }

  private findResistanceLevel(atmStrike: number, optionChain: Map<number, OptionChainData>): number {
    let maxCallOI = 0;
    let resistanceStrike = atmStrike;

    for (const [strike, data] of optionChain) {
      if (strike >= atmStrike && data.callOI > maxCallOI) {
        maxCallOI = data.callOI;
        resistanceStrike = strike;
      }
    }

    return resistanceStrike;
  }

  private findSupportLevel(atmStrike: number, optionChain: Map<number, OptionChainData>): number {
    let maxPutOI = 0;
    let supportStrike = atmStrike;

    for (const [strike, data] of optionChain) {
      if (strike <= atmStrike && data.putOI > maxPutOI) {
        maxPutOI = data.putOI;
        supportStrike = strike;
      }
    }

    return supportStrike;
  }
}