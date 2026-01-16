import { EventEmitter } from 'events';
import { MarketData, MarketRegime, OptionChainData } from '../../shared/models/market.model';
import { StrategySetup, TradingSignal } from '../../shared/models/signal.model';
import { MarketRegimeClassifier } from './classifiers/market-regime-classifier';
import { VwapPullbackStrategy } from './strategies/vwap-pullback.strategy';
import { BreakoutStrategy } from './strategies/breakout.strategy';
import { TrapDetectionStrategy } from './strategies/trap-detection.strategy';
import { MomentumScalpingStrategy } from './strategies/momentum-scalping.strategy';
import { VolumePriceScalpingStrategy } from './strategies/volume-price-scalping.strategy';
import { MeanReversionScalpingStrategy } from './strategies/mean-reversion-scalping.strategy';
import { EventScalpingStrategy } from './strategies/event-scalping.strategy';
import { logger } from '../../shared/utils/logger';

export class StrategyEngineService extends EventEmitter {
  private regimeClassifier: MarketRegimeClassifier;
  private strategies: Map<string, any> = new Map();
  private currentRegime: MarketRegime | null = null;
  private activeSetups: StrategySetup[] = [];

  constructor() {
    super();
    this.regimeClassifier = new MarketRegimeClassifier();
    this.initializeStrategies();
  }

  async initialize(): Promise<void> {
    try {
      logger.info('Strategy Engine Service initialized');
    } catch (error) {
      logger.error('Failed to initialize Strategy Engine Service:', error);
      throw error;
    }
  }

  private initializeStrategies(): void {
    // Original strategies
    this.strategies.set('vwap_pullback', new VwapPullbackStrategy());
    this.strategies.set('breakout', new BreakoutStrategy());
    this.strategies.set('trap_detection', new TrapDetectionStrategy());

    // New scalping strategies for 20+ point moves
    this.strategies.set('momentum_scalping', new MomentumScalpingStrategy());
    this.strategies.set('volume_price_scalping', new VolumePriceScalpingStrategy());
    this.strategies.set('mean_reversion_scalping', new MeanReversionScalpingStrategy());
    this.strategies.set('event_scalping', new EventScalpingStrategy());
  }

  async processMarketData(
    marketData: MarketData,
    optionChain: Map<number, OptionChainData>
  ): Promise<void> {
    try {
      this.currentRegime = this.regimeClassifier.classifyMarketRegime(marketData);

      this.activeSetups = [];

      for (const [strategyName, strategy] of this.strategies) {
        const isEligible = this.isStrategyEligible(strategyName, this.currentRegime);

        if (isEligible && strategy.analyze) {
          const setup = await strategy.analyze(marketData, optionChain, this.currentRegime);
          if (setup && setup.detected) {
            this.activeSetups.push(setup);
          }
        }
      }

      this.emit('regimeUpdate', this.currentRegime);
      this.emit('setupsUpdate', this.activeSetups);

    } catch (error) {
      logger.error('Error processing market data in strategy engine:', error);
    }
  }

  private isStrategyEligible(strategyName: string, regime: MarketRegime): boolean {
    const eligibilityMap: Record<string, MarketRegime['type'][]> = {
      // Original strategies
      'vwap_pullback': ['TREND_MOMENTUM'],
      'breakout': ['BREAKOUT_VOLATILITY_EXPANSION', 'TREND_MOMENTUM'],
      'trap_detection': ['BREAKOUT_VOLATILITY_EXPANSION', 'RANGE_LOW_VOLATILITY'],

      // New scalping strategies - more aggressive, work in multiple regimes
      'momentum_scalping': ['TREND_MOMENTUM', 'BREAKOUT_VOLATILITY_EXPANSION'],
      'volume_price_scalping': ['TREND_MOMENTUM', 'BREAKOUT_VOLATILITY_EXPANSION', 'RANGE_LOW_VOLATILITY'],
      'mean_reversion_scalping': ['RANGE_LOW_VOLATILITY', 'TREND_MOMENTUM'],
      'event_scalping': ['BREAKOUT_VOLATILITY_EXPANSION', 'TREND_MOMENTUM']
    };

    return eligibilityMap[strategyName]?.includes(regime.type) || false;
  }

  async generateSignals(): Promise<TradingSignal[]> {
    const signals: TradingSignal[] = [];

    for (const setup of this.activeSetups) {
      // Lower confidence threshold for scalping strategies (0.65 vs 0.6)
      const isScalpingStrategy = this.isScalpingStrategy(setup.name);
      const confidenceThreshold = isScalpingStrategy ? 0.65 : 0.6;

      if (setup.detected && setup.confidence > confidenceThreshold) {
        const signal = await this.createTradingSignal(setup);
        if (signal) {
          signals.push(signal);
        }
      }
    }

    return signals;
  }

  private async createTradingSignal(setup: StrategySetup): Promise<TradingSignal | null> {
    if (!this.currentRegime || !setup.direction) {
      return null;
    }

    const isScalping = this.isScalpingStrategy(setup.name);
    const profitTarget = this.calculateProfitTarget(setup, isScalping);
    const stopLoss = this.calculateStopLoss(setup, isScalping);
    const entryZone = this.calculateEntryZone(setup);
    const expectedMove = this.calculateExpectedMove(setup, isScalping);

    const signal: TradingSignal = {
      id: `${setup.name}_${Date.now()}`,
      symbol: 'NIFTY', // Add symbol field
      strategy: setup.name,
      marketRegime: this.currentRegime.type,
      direction: setup.direction,
      entryZone,
      strikeType: this.determineStrikeType(setup),
      confidence: this.mapConfidenceGrade(setup.confidence),
      riskLevel: this.determineRiskLevel(setup),
      reasoning: this.buildReasoning(setup),
      validUntil: new Date(Date.now() + (isScalping ? 10 : 15) * 60 * 1000), // Shorter validity for scalping
      timestamp: new Date(),
      metadata: {
        currentPrice: this.getCurrentPrice(),
        targetPrice: profitTarget,
        stopLoss: stopLoss,
        expectedMove: expectedMove,
        ivRank: this.estimateIVRank(),
        deltaSuggestion: this.calculateDeltaSuggestion(setup),
        thetaWarning: this.assessThetaRisk(setup, isScalping)
      }
    };

    return signal;
  }

  private determineStrikeType(setup: StrategySetup): TradingSignal['strikeType'] {
    if (!this.currentRegime) return 'ATM';

    switch (this.currentRegime.type) {
      case 'TREND_MOMENTUM':
        return setup.confidence > 0.8 ? 'ATM' : 'ITM_1';
      case 'BREAKOUT_VOLATILITY_EXPANSION':
        return 'ATM';
      case 'RANGE_LOW_VOLATILITY':
        return 'ITM_2';
      default:
        return 'ATM';
    }
  }

  private mapConfidenceGrade(confidence: number): 'A' | 'B' | 'C' {
    if (confidence >= 0.8) return 'A';
    if (confidence >= 0.6) return 'B';
    return 'C';
  }

  private determineRiskLevel(setup: StrategySetup): 'HIGH' | 'MEDIUM' | 'LOW' {
    const metConditions = setup.conditions.filter(c => c.met).length;
    const totalConditions = setup.conditions.length;
    const ratio = metConditions / totalConditions;

    if (ratio >= 0.8) return 'LOW';
    if (ratio >= 0.6) return 'MEDIUM';
    return 'HIGH';
  }

  private buildReasoning(setup: StrategySetup): string[] {
    const reasoning: string[] = [];

    setup.conditions.forEach(condition => {
      if (condition.met) {
        reasoning.push(`✓ ${condition.name}: ${condition.value.toFixed(2)}`);
      }
    });

    return reasoning;
  }

  public getCurrentMarketRegime(): MarketRegime | null {
    return this.currentRegime;
  }

  public getActiveSetups(): StrategySetup[] {
    return this.activeSetups;
  }

  private isScalpingStrategy(strategyName: string): boolean {
    const scalpingStrategies = [
      'Momentum Scalping',
      'Volume-Price Scalping',
      'Mean Reversion Scalping',
      'Event-Driven Scalping'
    ];
    return scalpingStrategies.includes(strategyName);
  }

  private calculateProfitTarget(setup: StrategySetup, isScalping: boolean): number {
    if (!this.currentRegime) return 0;

    const currentPrice = this.getCurrentPrice();
    const baseTarget = isScalping ? 20 : 50; // 20 points for scalping, 50 for regular

    // Adjust target based on volatility and confidence
    const volatilityMultiplier = this.currentRegime.indicators.atrTrend > 60 ? 1.3 : 1.0;
    const confidenceMultiplier = setup.confidence > 0.8 ? 1.2 : 1.0;

    const targetPoints = baseTarget * volatilityMultiplier * confidenceMultiplier;

    return setup.direction === 'CALL'
      ? currentPrice + targetPoints
      : currentPrice - targetPoints;
  }

  private calculateStopLoss(setup: StrategySetup, isScalping: boolean): number {
    const currentPrice = this.getCurrentPrice();
    const baseStop = isScalping ? 8 : 20; // Tighter stops for scalping

    // Adjust based on volatility
    const volatilityAdjustment = this.currentRegime?.indicators.atrTrend || 50;
    const stopPoints = baseStop * (volatilityAdjustment / 50);

    return setup.direction === 'CALL'
      ? currentPrice - stopPoints
      : currentPrice + stopPoints;
  }

  private calculateEntryZone(setup: StrategySetup): { min: number; max: number } {
    const currentPrice = this.getCurrentPrice();
    const entryRange = this.isScalpingStrategy(setup.name) ? 3 : 5; // Tighter entry for scalping

    return {
      min: currentPrice - entryRange,
      max: currentPrice + entryRange
    };
  }

  private calculateExpectedMove(setup: StrategySetup, isScalping: boolean): number {
    if (!this.currentRegime) return 20;

    const atr = this.currentRegime.indicators.atrTrend || 50;
    const confidenceMultiplier = setup.confidence > 0.8 ? 1.2 : 1.0;

    return isScalping
      ? Math.min(atr * 0.4 * confidenceMultiplier, 30) // Cap scalping moves at 30 points
      : atr * 0.6 * confidenceMultiplier;
  }

  private getCurrentPrice(): number {
    // In a real implementation, this would get the latest market price
    // For now, return a placeholder or the last processed price
    return 23500; // NIFTY approximate level
  }

  private estimateIVRank(): number {
    // Simplified IV rank calculation
    if (!this.currentRegime) return 0.5;

    const volatility = this.currentRegime.indicators.atrTrend;

    // Convert ATR-based volatility to IV rank approximation
    if (volatility > 80) return 0.9;
    if (volatility > 60) return 0.7;
    if (volatility > 40) return 0.5;
    return 0.3;
  }

  private calculateDeltaSuggestion(setup: StrategySetup): string {
    if (!this.currentRegime) return 'ATM (0.50)';

    const isScalping = this.isScalpingStrategy(setup.name);
    const confidence = setup.confidence;

    if (isScalping) {
      // Scalping prefers higher delta options for quick moves
      if (confidence > 0.8) return 'ITM (0.60-0.70)';
      return 'ATM (0.50-0.55)';
    } else {
      // Regular strategies can use lower delta
      if (confidence > 0.8) return 'ATM (0.50)';
      return 'OTM (0.30-0.40)';
    }
  }

  private assessThetaRisk(setup: StrategySetup, isScalping: boolean): string {
    const now = new Date();
    // Calculate default validity based on signal type
    const defaultValidityMinutes = isScalping ? 10 : 15;
    const validUntil = new Date(now.getTime() + defaultValidityMinutes * 60 * 1000);
    const timeToExpiry = (validUntil.getTime() - now.getTime()) / (1000 * 60); // minutes

    if (isScalping && timeToExpiry < 15) {
      return 'HIGH - Quick execution needed for scalping';
    } else if (timeToExpiry < 30) {
      return 'MODERATE - Time decay active';
    } else {
      return 'LOW - Sufficient time remaining';
    }
  }
}