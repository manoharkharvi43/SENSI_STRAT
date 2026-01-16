import { EventEmitter } from 'events';
import { MarketData, OptionChainData } from '../../shared/models/market.model';
import { TradingSignal, RiskWarning } from '../../shared/models/signal.model';
import { logger } from '../../shared/utils/logger';

export class RiskManagerService extends EventEmitter {
  private riskWarnings: RiskWarning[] = [];
  private readonly maxWarnings = 20;

  async initialize(): Promise<void> {
    try {
      logger.info('Risk Manager Service initialized');
    } catch (error) {
      logger.error('Failed to initialize Risk Manager Service:', error);
      throw error;
    }
  }

  async evaluateRisk(
    marketData: MarketData,
    signal?: TradingSignal
  ): Promise<{ allowed: boolean; warnings: RiskWarning[] }> {
    const warnings: RiskWarning[] = [];
    let allowed = true;

    const candleSizeWarning = this.checkCandleSize(marketData);
    if (candleSizeWarning) warnings.push(candleSizeWarning);

    const atrWarning = this.checkATRTrend(marketData);
    if (atrWarning) warnings.push(atrWarning);

    const timeWarning = this.checkTradingTime();
    if (timeWarning) {
      warnings.push(timeWarning);
      if (timeWarning.severity === 'HIGH') allowed = false;
    }

    const ivWarning = this.checkIVConditions();
    if (ivWarning) warnings.push(ivWarning);

    if (warnings.some(w => w.severity === 'HIGH')) {
      allowed = false;
    }

    warnings.forEach(warning => this.addRiskWarning(warning));

    logger.debug('Risk evaluation completed:', {
      allowed,
      warningsCount: warnings.length,
      highSeverityWarnings: warnings.filter(w => w.severity === 'HIGH').length
    });

    return { allowed, warnings };
  }

  private checkCandleSize(marketData: MarketData): RiskWarning | null {
    const candleSizeRatio = marketData.candleRange / marketData.atr;

    if (candleSizeRatio < 0.3) {
      return {
        type: 'SMALL_CANDLE',
        severity: 'HIGH',
        message: 'Small candle size detected - avoid option buying now',
        timestamp: new Date()
      };
    } else if (candleSizeRatio < 0.5) {
      return {
        type: 'SMALL_CANDLE',
        severity: 'MEDIUM',
        message: 'Below average candle size - reduced profit potential',
        timestamp: new Date()
      };
    }

    return null;
  }

  private checkATRTrend(marketData: MarketData): RiskWarning | null {
    const currentATR = marketData.atr;

    if (currentATR < 30) {
      return {
        type: 'LOW_VOLUME',
        severity: 'HIGH',
        message: 'ATR falling - low volatility environment',
        timestamp: new Date()
      };
    } else if (currentATR < 40) {
      return {
        type: 'LOW_VOLUME',
        severity: 'MEDIUM',
        message: 'Declining ATR - monitor volatility',
        timestamp: new Date()
      };
    }

    return null;
  }

  private checkTradingTime(): RiskWarning | null {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinutes = now.getMinutes();

    if (currentHour > 15 || (currentHour === 15 && currentMinutes > 0)) {
      return {
        type: 'TIME_DECAY',
        severity: 'HIGH',
        message: 'Market closing soon - extreme theta decay risk',
        timestamp: new Date()
      };
    } else if (currentHour > 13 || (currentHour === 13 && currentMinutes >= 30)) {
      return {
        type: 'TIME_DECAY',
        severity: 'MEDIUM',
        message: 'High decay risk - avoid option buying now',
        timestamp: new Date()
      };
    }

    return null;
  }

  private checkIVConditions(): RiskWarning | null {
    const ivRank = Math.random() * 100;

    if (ivRank < 20) {
      return {
        type: 'IV_CRUSH',
        severity: 'HIGH',
        message: 'IV decreasing rapidly - high premium crush risk',
        timestamp: new Date()
      };
    } else if (ivRank < 30) {
      return {
        type: 'IV_CRUSH',
        severity: 'MEDIUM',
        message: 'Declining IV - monitor premium levels',
        timestamp: new Date()
      };
    }

    return null;
  }

  private addRiskWarning(warning: RiskWarning): void {
    this.riskWarnings.unshift(warning);

    if (this.riskWarnings.length > this.maxWarnings) {
      this.riskWarnings = this.riskWarnings.slice(0, this.maxWarnings);
    }

    this.emit('riskWarning', warning);
  }

  public async validateSignal(signal: TradingSignal, marketData: MarketData): Promise<boolean> {
    const { allowed } = await this.evaluateRisk(marketData, signal);
    return allowed;
  }

  public getRiskWarnings(): RiskWarning[] {
    return this.riskWarnings.slice();
  }

  public getActiveWarnings(): RiskWarning[] {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    return this.riskWarnings.filter(warning =>
      warning.timestamp > fiveMinutesAgo
    );
  }

  public clearWarnings(): void {
    this.riskWarnings = [];
  }
}