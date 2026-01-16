import { EventEmitter } from 'events';
import { TradingSignal, SignalScore, RiskWarning } from '../../shared/models/signal.model';
import { MarketData, OptionChainData } from '../../shared/models/market.model';
import { logger } from '../../shared/utils/logger';

export class SignalProcessorService extends EventEmitter {
  private activeSignals: TradingSignal[] = [];
  private signalHistory: TradingSignal[] = [];

  async initialize(): Promise<void> {
    try {
      this.startSignalCleanup();
      logger.info('Signal Processor Service initialized');
    } catch (error) {
      logger.error('Failed to initialize Signal Processor Service:', error);
      throw error;
    }
  }

  async processSignal(signal: TradingSignal, marketData: MarketData): Promise<TradingSignal> {
    const enhancedSignal = await this.enhanceSignal(signal, marketData);
    const scoredSignal = await this.scoreSignal(enhancedSignal, marketData);

    if (scoredSignal.confidence !== 'C') {
      this.addActiveSignal(scoredSignal);
    }

    logger.debug('Signal processed:', {
      id: scoredSignal.id,
      strategy: scoredSignal.strategy,
      confidence: scoredSignal.confidence,
      direction: scoredSignal.direction
    });

    return scoredSignal;
  }

  private async enhanceSignal(signal: TradingSignal, marketData: MarketData): Promise<TradingSignal> {
    const enhancedSignal = { ...signal };

    enhancedSignal.entryZone = {
      min: marketData.price - (marketData.atr * 0.3),
      max: marketData.price + (marketData.atr * 0.3)
    };

    enhancedSignal.metadata = {
      ...enhancedSignal.metadata,
      currentPrice: marketData.price,
      targetPrice: this.calculateTargetPrice(marketData, signal.direction),
      stopLoss: this.calculateStopLoss(marketData, signal.direction),
      expectedMove: marketData.atr,
      ivRank: this.calculateIVRank(),
      deltaSuggestion: this.calculateDeltaSuggestion(signal.strikeType),
      thetaWarning: this.checkThetaWarning()
    };

    return enhancedSignal;
  }

  private calculateTargetPrice(marketData: MarketData, direction: 'CALL' | 'PUT'): number {
    const moveSize = marketData.atr * 1.5;
    return direction === 'CALL'
      ? marketData.price + moveSize
      : marketData.price - moveSize;
  }

  private calculateStopLoss(marketData: MarketData, direction: 'CALL' | 'PUT'): number {
    const stopSize = marketData.atr * 0.8;
    return direction === 'CALL'
      ? marketData.price - stopSize
      : marketData.price + stopSize;
  }

  private calculateIVRank(): number {
    return Math.random() * 100;
  }

  private calculateDeltaSuggestion(strikeType: string): string {
    switch (strikeType) {
      case 'ATM': return 'ATM (0.50)';
      case 'ITM_1': return 'ITM (0.60-0.65)';
      case 'ITM_2': return 'ITM (0.70-0.75)';
      case 'OTM_1': return 'OTM (0.30-0.35)';
      case 'OTM_2': return 'OTM (0.20-0.25)';
      default: return 'ATM (0.50)';
    }
  }

  private checkThetaWarning(): string {
    const currentHour = new Date().getHours();
    const currentMinutes = new Date().getMinutes();
    const timeAfter1330 = currentHour > 13 || (currentHour === 13 && currentMinutes >= 30);

    if (timeAfter1330) {
      return 'HIGH - Time decay active after 1:30 PM';
    }
    return 'LOW - Good time for option entry';
  }

  private async scoreSignal(signal: TradingSignal, marketData: MarketData): Promise<TradingSignal> {
    const score = this.calculateSignalScore(signal, marketData);

    return {
      ...signal,
      confidence: score.grade,
      riskLevel: this.adjustRiskLevel(signal.riskLevel, score)
    };
  }

  private calculateSignalScore(signal: TradingSignal, marketData: MarketData): SignalScore {
    const trendAlignment = this.scoreTrendAlignment(marketData);
    const volumeConfirmation = this.scoreVolumeConfirmation(marketData);
    const oiConfirmation = Math.random() * 100;
    const volatilityCondition = this.scoreVolatilityCondition(marketData);

    const overall = (
      trendAlignment * 0.3 +
      volumeConfirmation * 0.25 +
      oiConfirmation * 0.25 +
      volatilityCondition * 0.2
    );

    let grade: 'A' | 'B' | 'C';
    if (overall >= 80) grade = 'A';
    else if (overall >= 60) grade = 'B';
    else grade = 'C';

    return {
      trendAlignment,
      volumeConfirmation,
      oiConfirmation,
      volatilityCondition,
      overall,
      grade
    };
  }

  private scoreTrendAlignment(marketData: MarketData): number {
    const emaAlignment = marketData.ema20 > marketData.ema50 ? 100 : 0;
    const vwapAlignment = marketData.price > marketData.vwap ? 100 : 0;

    return (emaAlignment + vwapAlignment) / 2;
  }

  private scoreVolumeConfirmation(marketData: MarketData): number {
    return Math.min(100, (marketData.volume / 500000) * 100);
  }

  private scoreVolatilityCondition(marketData: MarketData): number {
    const atrScore = Math.min(100, (marketData.atr / 100) * 100);
    return atrScore;
  }

  private adjustRiskLevel(currentRisk: string, score: SignalScore): 'HIGH' | 'MEDIUM' | 'LOW' {
    if (score.overall >= 80) return 'LOW';
    if (score.overall >= 60) return 'MEDIUM';
    return 'HIGH';
  }

  private addActiveSignal(signal: TradingSignal): void {
    this.activeSignals.push(signal);
    this.signalHistory.push(signal);
    this.emit('newSignal', signal);
  }

  private startSignalCleanup(): void {
    setInterval(() => {
      const now = new Date();
      this.activeSignals = this.activeSignals.filter(signal =>
        signal.validUntil > now
      );
    }, 60000);
  }

  public getActiveSignals(): TradingSignal[] {
    return this.activeSignals.filter(signal =>
      signal.validUntil > new Date()
    );
  }

  public getSignalHistory(): TradingSignal[] {
    return this.signalHistory.slice(-50);
  }

  public removeSignal(signalId: string): void {
    this.activeSignals = this.activeSignals.filter(signal =>
      signal.id !== signalId
    );
  }
}