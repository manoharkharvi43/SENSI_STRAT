import { Request, Response } from 'express';
import { BacktestingEngineService } from './backtesting-engine.service';
import { BacktestConfig, BacktestResult } from './models/backtest.model';
import { logger } from '../../shared/utils/logger';

export class BacktestApiController {
  private backtestingEngine: BacktestingEngineService;

  constructor() {
    this.backtestingEngine = new BacktestingEngineService();
    this.backtestingEngine.initialize();
  }

  async runBacktest(req: Request, res: Response): Promise<void> {
    try {
      const config: BacktestConfig = this.validateBacktestConfig(req.body);

      logger.info('Starting backtest via API', {
        startDate: config.startDate,
        endDate: config.endDate,
        strategies: config.enabledStrategies
      });

      // Run backtest
      const result = await this.backtestingEngine.runBacktest(config);

      res.json({
        success: true,
        data: result,
        message: 'Backtest completed successfully'
      });

    } catch (error) {
      logger.error('Backtest API error:', error);
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        message: 'Backtest failed'
      });
    }
  }

  async getBacktestStatus(req: Request, res: Response): Promise<void> {
    try {
      const isRunning = this.backtestingEngine.isBacktestRunning();
      const runningBacktest = this.backtestingEngine.getRunningBacktest();

      res.json({
        success: true,
        data: {
          isRunning,
          currentBacktest: runningBacktest
        }
      });

    } catch (error) {
      logger.error('Error getting backtest status:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get backtest status'
      });
    }
  }

  async stopBacktest(req: Request, res: Response): Promise<void> {
    try {
      this.backtestingEngine.stopBacktest();

      res.json({
        success: true,
        message: 'Backtest stopped successfully'
      });

    } catch (error) {
      logger.error('Error stopping backtest:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to stop backtest'
      });
    }
  }

  async runStrategyComparison(req: Request, res: Response): Promise<void> {
    try {
      const baseConfig = this.validateBacktestConfig(req.body.baseConfig);
      const strategyConfigs = req.body.strategies as string[][];

      if (!Array.isArray(strategyConfigs) || strategyConfigs.length === 0) {
        throw new Error('Invalid strategy configurations');
      }

      logger.info('Starting strategy comparison backtest', {
        baseConfig: baseConfig.startDate,
        strategies: strategyConfigs
      });

      const results: BacktestResult[] = [];

      // Run backtest for each strategy combination
      for (const strategies of strategyConfigs) {
        const config: BacktestConfig = {
          ...baseConfig,
          enabledStrategies: strategies
        };

        const result = await this.backtestingEngine.runBacktest(config);
        results.push(result);
      }

      // Generate comparison analysis
      const comparison = this.generateStrategyComparison(results);

      res.json({
        success: true,
        data: {
          individual: results,
          comparison
        },
        message: 'Strategy comparison completed successfully'
      });

    } catch (error) {
      logger.error('Strategy comparison error:', error);
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async getBacktestTemplates(req: Request, res: Response): Promise<void> {
    try {
      const templates = [
        {
          name: 'Quick Test (1 Week)',
          config: {
            startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
            endDate: new Date(),
            initialCapital: 100000,
            positionSize: 10000,
            maxConcurrentTrades: 3,
            enabledStrategies: ['VWAP Pullback Continuation'],
            slippageModel: { type: 'PERCENTAGE', value: 10 },
            commissionModel: {
              brokerType: 'ZERODHA',
              perTradeFee: 20,
              percentageFee: 0.05,
              gst: 18,
              stt: 0.025,
              stampDuty: 0.003
            },
            riskManagement: {
              stopLossPercentage: 20,
              trailingStopLoss: false,
              maxDailyLoss: 5000,
              maxDrawdown: 15,
              timeBasedExit: { enabled: true, exitTime: "15:00", forceExit: true }
            },
            dataSource: {
              symbol: 'NIFTY',
              includeOptionChain: true,
              timeframe: '1m'
            }
          }
        },
        {
          name: 'Monthly Analysis',
          config: {
            startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
            endDate: new Date(),
            initialCapital: 200000,
            positionSize: 15000,
            maxConcurrentTrades: 5,
            enabledStrategies: ['VWAP Pullback Continuation', 'Breakout'],
            slippageModel: { type: 'VARIABLE', value: 15, minSlippage: 5, maxSlippage: 25 },
            commissionModel: {
              brokerType: 'ZERODHA',
              perTradeFee: 20,
              percentageFee: 0.05,
              gst: 18,
              stt: 0.025,
              stampDuty: 0.003
            },
            riskManagement: {
              stopLossPercentage: 25,
              trailingStopLoss: true,
              trailingStopPercentage: 10,
              maxDailyLoss: 8000,
              maxDrawdown: 20,
              timeBasedExit: { enabled: true, exitTime: "15:00", forceExit: true }
            },
            dataSource: {
              symbol: 'NIFTY',
              includeOptionChain: true,
              timeframe: '1m'
            }
          }
        },
        {
          name: 'All Strategies Comparison',
          config: {
            startDate: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
            endDate: new Date(),
            initialCapital: 150000,
            positionSize: 12000,
            maxConcurrentTrades: 4,
            enabledStrategies: ['VWAP Pullback Continuation', 'Breakout', 'Trap Detection'],
            slippageModel: { type: 'PERCENTAGE', value: 12 },
            commissionModel: {
              brokerType: 'ZERODHA',
              perTradeFee: 20,
              percentageFee: 0.05,
              gst: 18,
              stt: 0.025,
              stampDuty: 0.003
            },
            riskManagement: {
              stopLossPercentage: 22,
              trailingStopLoss: true,
              trailingStopPercentage: 12,
              maxDailyLoss: 6000,
              maxDrawdown: 18,
              timeBasedExit: { enabled: true, exitTime: "15:00", forceExit: true }
            },
            dataSource: {
              symbol: 'NIFTY',
              includeOptionChain: true,
              timeframe: '1m'
            }
          }
        }
      ];

      res.json({
        success: true,
        data: templates
      });

    } catch (error) {
      logger.error('Error getting backtest templates:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get templates'
      });
    }
  }

  private validateBacktestConfig(body: any): BacktestConfig {
    if (!body.startDate || !body.endDate) {
      throw new Error('Start date and end date are required');
    }

    if (!body.initialCapital || body.initialCapital <= 0) {
      throw new Error('Valid initial capital is required');
    }

    if (!body.positionSize || body.positionSize <= 0) {
      throw new Error('Valid position size is required');
    }

    // Set defaults for missing fields
    const config: BacktestConfig = {
      startDate: new Date(body.startDate),
      endDate: new Date(body.endDate),
      initialCapital: body.initialCapital,
      positionSize: body.positionSize,
      maxConcurrentTrades: body.maxConcurrentTrades || 3,
      enabledStrategies: body.enabledStrategies || [],
      minConfidence: body.minConfidence || 'C',
      slippageModel: body.slippageModel || {
        type: 'PERCENTAGE',
        value: 10 // 10 basis points
      },
      commissionModel: body.commissionModel || {
        brokerType: 'ZERODHA',
        perTradeFee: 20,
        percentageFee: 0.05,
        gst: 18,
        stt: 0.025,
        stampDuty: 0.003
      },
      riskManagement: body.riskManagement || {
        stopLossPercentage: 20,
        trailingStopLoss: false,
        maxDailyLoss: 5000,
        maxDrawdown: 15,
        timeBasedExit: {
          enabled: true,
          exitTime: "15:00",
          forceExit: true
        }
      },
      dataSource: body.dataSource || {
        symbol: 'NIFTY',
        includeOptionChain: true,
        timeframe: '1m'
      }
    };

    // Validate date range
    if (config.startDate >= config.endDate) {
      throw new Error('Start date must be before end date');
    }

    // Validate position size vs initial capital
    if (config.positionSize > config.initialCapital * 0.5) {
      throw new Error('Position size too large relative to initial capital');
    }

    return config;
  }

  private generateStrategyComparison(results: BacktestResult[]): any {
    if (results.length === 0) return {};

    const comparison = {
      summary: {
        totalRuns: results.length,
        bestPerformingStrategy: '',
        bestReturn: -Infinity,
        bestSharpeRatio: -Infinity,
        lowestDrawdown: Infinity
      },
      metrics: results.map((result, index) => ({
        run: index + 1,
        strategies: result.config.enabledStrategies,
        return: result.metrics.totalReturnPercentage,
        winRate: result.metrics.winRate,
        sharpeRatio: result.metrics.sharpeRatio,
        maxDrawdown: result.metrics.maxDrawdownPercentage,
        totalTrades: result.metrics.totalTrades,
        profitFactor: result.metrics.profitFactor
      }))
    };

    // Find best performing strategies
    results.forEach((result, index) => {
      if (result.metrics.totalReturnPercentage > comparison.summary.bestReturn) {
        comparison.summary.bestReturn = result.metrics.totalReturnPercentage;
        comparison.summary.bestPerformingStrategy = result.config.enabledStrategies.join(', ');
      }

      if (result.metrics.sharpeRatio > comparison.summary.bestSharpeRatio) {
        comparison.summary.bestSharpeRatio = result.metrics.sharpeRatio;
      }

      if (result.metrics.maxDrawdownPercentage < comparison.summary.lowestDrawdown) {
        comparison.summary.lowestDrawdown = result.metrics.maxDrawdownPercentage;
      }
    });

    return comparison;
  }

  // WebSocket event handlers for real-time updates
  setupWebSocketHandlers(io: any): void {
    this.backtestingEngine.on('progress', (progress) => {
      io.emit('backtestProgress', progress);
    });

    this.backtestingEngine.on('backtestComplete', (result) => {
      io.emit('backtestComplete', result);
    });

    // Handle client connections
    io.on('connection', (socket: any) => {
      socket.on('startBacktest', async (config: any) => {
        try {
          const validConfig = this.validateBacktestConfig(config);
          await this.backtestingEngine.runBacktest(validConfig);
        } catch (error) {
          socket.emit('backtestError', {
            error: error instanceof Error ? error.message : 'Unknown error'
          });
        }
      });

      socket.on('stopBacktest', () => {
        this.backtestingEngine.stopBacktest();
      });

      socket.on('getBacktestStatus', () => {
        const status = {
          isRunning: this.backtestingEngine.isBacktestRunning(),
          current: this.backtestingEngine.getRunningBacktest()
        };
        socket.emit('backtestStatus', status);
      });
    });
  }
}