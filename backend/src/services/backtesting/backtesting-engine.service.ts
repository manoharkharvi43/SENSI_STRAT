import { EventEmitter } from 'events';
import { MarketData, MarketRegime, OptionChainData } from '../../shared/models/market.model';
import { TradingSignal, StrategySetup } from '../../shared/models/signal.model';
import { BacktestConfig, BacktestResult, Trade, PerformanceMetrics } from './models/backtest.model';
import { CandleReplayService } from './candle-replay.service';
import { TradeSimulator } from './trade-simulator.service';
import { PerformanceAnalyzer } from './performance-analyzer.service';
import { StrategyEngineService } from '../strategy-engine/strategy-engine.service';
import { RiskManagerService } from '../risk-manager/risk-manager.service';
import { SignalProcessorService } from '../signal-processor/signal-processor.service';
import { logger } from '../../shared/utils/logger';

export class BacktestingEngineService extends EventEmitter {
  private candleReplayService: CandleReplayService;
  private tradeSimulator: TradeSimulator;
  private performanceAnalyzer: PerformanceAnalyzer;
  private strategyEngine: StrategyEngineService;
  private riskManager: RiskManagerService;
  private signalProcessor: SignalProcessorService;

  private isRunning: boolean = false;
  private currentConfig: BacktestConfig | null = null;
  private trades: Trade[] = [];
  private currentEquity: number = 0;
  private maxDrawdown: number = 0;
  private peakEquity: number = 0;

  constructor() {
    super();
    this.candleReplayService = new CandleReplayService();
    this.tradeSimulator = new TradeSimulator();
    this.performanceAnalyzer = new PerformanceAnalyzer();

    // Use same strategy engine but in backtest mode
    this.strategyEngine = new StrategyEngineService();
    this.riskManager = new RiskManagerService();
    this.signalProcessor = new SignalProcessorService();

    this.setupEventListeners();
  }

  async initialize(): Promise<void> {
    try {
      await this.strategyEngine.initialize();
      await this.riskManager.initialize();
      await this.signalProcessor.initialize();

      logger.info('Backtesting Engine Service initialized');
    } catch (error) {
      logger.error('Failed to initialize Backtesting Engine Service:', error);
      throw error;
    }
  }

  private setupEventListeners(): void {
    this.candleReplayService.on('candle', this.handleCandle.bind(this));
    this.candleReplayService.on('complete', this.handleBacktestComplete.bind(this));
    this.strategyEngine.on('setupsUpdate', this.handleStrategySetups.bind(this));
    this.tradeSimulator.on('tradeExecuted', this.handleTradeExecution.bind(this));
  }

  async runBacktest(config: BacktestConfig): Promise<BacktestResult> {
    if (this.isRunning) {
      throw new Error('Backtest already running');
    }

    try {
      this.isRunning = true;
      this.currentConfig = config;
      this.resetState();

      logger.info('Starting backtest', {
        startDate: config.startDate,
        endDate: config.endDate,
        initialCapital: config.initialCapital
      });

      // Load historical data
      await this.candleReplayService.loadHistoricalData(config);

      // Start candle-by-candle replay
      await this.candleReplayService.startReplay();

      // Generate final results
      const result = await this.generateBacktestResult();

      this.emit('backtestComplete', result);
      return result;

    } catch (error) {
      logger.error('Backtest failed:', error);
      throw error;
    } finally {
      this.isRunning = false;
    }
  }

  private resetState(): void {
    this.trades = [];
    this.currentEquity = this.currentConfig?.initialCapital || 100000;
    this.peakEquity = this.currentEquity;
    this.maxDrawdown = 0;
  }

  private async handleCandle(marketData: MarketData, optionChain: Map<number, OptionChainData>): Promise<void> {
    try {
      // Process market data through strategy engine (same as live)
      await this.strategyEngine.processMarketData(marketData, optionChain);

      // Update existing trades
      await this.tradeSimulator.updateTrades(marketData, optionChain);

      // Check for risk warnings
      const riskWarnings = await this.riskManager.evaluateRisk(marketData);

      // Update equity and drawdown tracking
      this.updateEquityMetrics();

      // Emit progress update
      this.emit('progress', {
        timestamp: marketData.timestamp,
        equity: this.currentEquity,
        trades: this.trades.length,
        drawdown: this.calculateCurrentDrawdown()
      });

    } catch (error) {
      logger.error('Error handling candle in backtest:', error);
    }
  }

  private async handleStrategySetups(setups: StrategySetup[]): Promise<void> {
    if (!this.currentConfig) return;

    // Generate signals from setups (same logic as live)
    const signals = await this.strategyEngine.generateSignals();

    // Filter signals based on backtest configuration
    const filteredSignals = this.filterSignalsForBacktest(signals);

    // Execute trades for valid signals
    for (const signal of filteredSignals) {
      if (this.shouldExecuteSignal(signal)) {
        await this.tradeSimulator.executeSignal(signal, this.currentConfig);
      }
    }
  }

  private filterSignalsForBacktest(signals: TradingSignal[]): TradingSignal[] {
    if (!this.currentConfig) return signals;

    return signals.filter(signal => {
      // Apply strategy filters if specified
      if (this.currentConfig!.enabledStrategies.length > 0) {
        return this.currentConfig!.enabledStrategies.includes(signal.strategy);
      }

      // Apply confidence filter
      const confidenceMap = { 'A': 3, 'B': 2, 'C': 1 };
      const minConfidenceValue = this.currentConfig!.minConfidence ?
        confidenceMap[this.currentConfig!.minConfidence] : 1;
      return confidenceMap[signal.confidence] >= minConfidenceValue;
    });
  }

  private shouldExecuteSignal(signal: TradingSignal): boolean {
    if (!this.currentConfig) return false;

    // Check if we have enough capital
    const requiredCapital = this.currentConfig.positionSize;
    if (this.currentEquity < requiredCapital) {
      return false;
    }

    // Check maximum concurrent trades
    const activeTrades = this.trades.filter(t => !t.exitTime);
    if (activeTrades.length >= this.currentConfig.maxConcurrentTrades) {
      return false;
    }

    return true;
  }

  private handleTradeExecution(trade: Trade): void {
    this.trades.push(trade);
    this.currentEquity += trade.pnl || 0;

    logger.debug('Trade executed in backtest:', {
      tradeId: trade.id,
      signal: trade.signalId,
      pnl: trade.pnl,
      newEquity: this.currentEquity
    });
  }

  private updateEquityMetrics(): void {
    if (this.currentEquity > this.peakEquity) {
      this.peakEquity = this.currentEquity;
    }

    const currentDrawdown = this.calculateCurrentDrawdown();
    if (currentDrawdown > this.maxDrawdown) {
      this.maxDrawdown = currentDrawdown;
    }
  }

  private calculateCurrentDrawdown(): number {
    if (this.peakEquity === 0) return 0;
    return ((this.peakEquity - this.currentEquity) / this.peakEquity) * 100;
  }

  private async handleBacktestComplete(): Promise<void> {
    logger.info('Backtest candle replay completed');
  }

  private async generateBacktestResult(): Promise<BacktestResult> {
    const metrics = this.performanceAnalyzer.calculateMetrics(this.trades, this.currentConfig!);

    return {
      config: this.currentConfig!,
      trades: this.trades,
      metrics,
      equity: this.currentEquity,
      startEquity: this.currentConfig!.initialCapital,
      maxDrawdown: this.maxDrawdown,
      completedAt: new Date()
    };
  }

  // Public methods for real-time monitoring
  public getRunningBacktest(): BacktestResult | null {
    if (!this.isRunning || !this.currentConfig) return null;

    const metrics = this.performanceAnalyzer.calculateMetrics(this.trades, this.currentConfig);

    return {
      config: this.currentConfig,
      trades: this.trades,
      metrics,
      equity: this.currentEquity,
      startEquity: this.currentConfig.initialCapital,
      maxDrawdown: this.maxDrawdown,
      completedAt: new Date()
    };
  }

  public stopBacktest(): void {
    if (this.isRunning) {
      this.candleReplayService.stopReplay();
      this.isRunning = false;
      logger.info('Backtest stopped by user');
    }
  }

  public isBacktestRunning(): boolean {
    return this.isRunning;
  }
}