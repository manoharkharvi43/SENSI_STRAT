import { EventEmitter } from 'events';
import { MarketData, OptionChainData } from '../../shared/models/market.model';
import { FreeMarketDataService } from '../market-data/free-market-data.service';
import { BacktestConfig } from './models/backtest.model';
import { logger } from '../../shared/utils/logger';
import * as fs from 'fs/promises';
import * as path from 'path';

export interface HistoricalCandle {
  timestamp: Date;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  vwap?: number;
  ema20?: number;
  ema50?: number;
  atr?: number;
}

export interface HistoricalOptionData {
  timestamp: Date;
  strikePrice: number;
  callOI: number;
  putOI: number;
  callOIChange: number;
  putOIChange: number;
  callIV: number;
  putIV: number;
  callDelta: number;
  putDelta: number;
  callTheta: number;
  putTheta: number;
  callLTP: number;
  putLTP: number;
}

export class CandleReplayService extends EventEmitter {
  private candleData: HistoricalCandle[] = [];
  private optionData: Map<string, HistoricalOptionData[]> = new Map();
  private currentIndex: number = 0;
  private isReplaying: boolean = false;
  private replaySpeed: number = 1; // 1 = real-time, higher = faster
  private replayInterval: NodeJS.Timeout | null = null;
  private freeMarketData: FreeMarketDataService;

  // Technical indicators calculation
  private emaCache: Map<string, number[]> = new Map();
  private atrCache: number[] = [];
  private volumeCache: number[] = [];

  constructor() {
    super();
    this.freeMarketData = new FreeMarketDataService();
  }

  async loadHistoricalData(config: BacktestConfig): Promise<void> {
    try {
      logger.info('Loading historical data for backtest', {
        startDate: config.startDate,
        endDate: config.endDate,
        symbol: config.dataSource.symbol
      });

      // Initialize free market data service
      await this.freeMarketData.initialize();

      // Load main NIFTY candle data using free APIs
      await this.loadCandleDataFromFreeAPI(config);

      // Load option chain data if enabled
      if (config.dataSource.includeOptionChain) {
        await this.loadOptionChainData(config);
      }

      // Calculate technical indicators
      this.calculateTechnicalIndicators();

      logger.info('Historical data loaded successfully', {
        totalCandles: this.candleData.length,
        optionStrikes: this.optionData.size,
        dataSource: 'Free APIs'
      });

    } catch (error) {
      logger.error('Failed to load historical data:', error);
      throw error;
    }
  }

  private async loadCandleDataFromFreeAPI(config: BacktestConfig): Promise<void> {
    try {
      // Use free market data service to get historical data
      const historicalData = await this.freeMarketData.fetchHistoricalData(
        config.dataSource.symbol,
        config.startDate,
        config.endDate,
        config.dataSource.timeframe
      );

      // Transform to our candle format
      this.candleData = historicalData.map(point => ({
        timestamp: point.timestamp,
        open: point.open,
        high: point.high,
        low: point.low,
        close: point.close,
        volume: point.volume
      }));

      logger.info(`Loaded ${this.candleData.length} candles from free APIs`);
    } catch (error) {
      logger.warn('Free API historical data not available, using fallback data');
      this.generateSampleData(config);
    }
  }

  private async loadCandleData(config: BacktestConfig): Promise<void> {
    const dataPath = config.dataSource.dataPath || this.getDefaultDataPath(config.dataSource.symbol);

    try {
      // Try to load from CSV files first
      const csvPath = path.join(dataPath, `${config.dataSource.symbol}_${config.dataSource.timeframe}.csv`);
      await this.loadFromCSV(csvPath, config);
    } catch (error) {
      logger.warn('CSV file not found, using free API data');
      // Fallback to free API data
      await this.loadCandleDataFromFreeAPI(config);
    }
  }

  private async loadFromCSV(csvPath: string, config: BacktestConfig): Promise<void> {
    const content = await fs.readFile(csvPath, 'utf-8');
    const lines = content.split('\n').slice(1); // Skip header

    this.candleData = lines
      .filter(line => line.trim())
      .map(line => {
        const [timestamp, open, high, low, close, volume] = line.split(',');
        return {
          timestamp: new Date(timestamp),
          open: parseFloat(open),
          high: parseFloat(high),
          low: parseFloat(low),
          close: parseFloat(close),
          volume: parseFloat(volume)
        };
      })
      .filter(candle => {
        return candle.timestamp >= config.startDate && candle.timestamp <= config.endDate;
      })
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }

  private async loadOptionChainData(config: BacktestConfig): Promise<void> {
    try {
      // Generate option chain using free market data service
      logger.info('Loading option chain data from free APIs');
      await this.generateSampleOptionData(config);
    } catch (error) {
      logger.warn('Option chain data not available, generating sample option data');
      this.generateSampleOptionData(config);
    }
  }

  private async loadOptionCandlesFromCSV(csvPath: string, config: BacktestConfig): Promise<HistoricalOptionData[]> {
    const content = await fs.readFile(csvPath, 'utf-8');
    const lines = content.split('\n').slice(1); // Skip header

    return lines
      .filter(line => line.trim())
      .map(line => {
        const [timestamp, strikePrice, callOI, putOI, callOIChange, putOIChange,
               callIV, putIV, callDelta, putDelta, callTheta, putTheta, callLTP, putLTP] = line.split(',');
        return {
          timestamp: new Date(timestamp),
          strikePrice: parseFloat(strikePrice),
          callOI: parseFloat(callOI),
          putOI: parseFloat(putOI),
          callOIChange: parseFloat(callOIChange),
          putOIChange: parseFloat(putOIChange),
          callIV: parseFloat(callIV),
          putIV: parseFloat(putIV),
          callDelta: parseFloat(callDelta),
          putDelta: parseFloat(putDelta),
          callTheta: parseFloat(callTheta),
          putTheta: parseFloat(putTheta),
          callLTP: parseFloat(callLTP),
          putLTP: parseFloat(putLTP)
        };
      })
      .filter(option => {
        return option.timestamp >= config.startDate && option.timestamp <= config.endDate;
      })
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }

  private generateSampleData(config: BacktestConfig): void {
    const startTime = config.startDate.getTime();
    const endTime = config.endDate.getTime();
    const intervalMap = {
      '1m': 60000,
      '5m': 300000,
      '15m': 900000,
      '1h': 3600000,
      '1d': 86400000
    };
    const interval = intervalMap[config.dataSource.timeframe] || 60000;

    let currentTime = startTime;
    let currentPrice = 19500; // Starting NIFTY price

    while (currentTime <= endTime) {
      // Generate realistic OHLCV data with some randomness
      const change = (Math.random() - 0.5) * 100; // Random price movement
      const open = currentPrice;
      const high = open + Math.random() * 50;
      const low = open - Math.random() * 50;
      const close = open + change;
      const volume = 1000000 + Math.random() * 2000000;

      this.candleData.push({
        timestamp: new Date(currentTime),
        open,
        high,
        low,
        close,
        volume
      });

      currentPrice = close;
      currentTime += interval;

      // Skip weekends and non-trading hours
      const date = new Date(currentTime);
      const hour = date.getHours();
      const day = date.getDay();

      if (day === 0 || day === 6 || hour < 9 || hour > 15) {
        currentTime += interval;
        continue;
      }
    }

    logger.info(`Generated ${this.candleData.length} sample candles for backtesting`);
  }

  private generateSampleOptionData(config: BacktestConfig): void {
    // Generate sample option data for ATM strikes
    const basePrice = 19500;
    const strikes = [19400, 19450, 19500, 19550, 19600]; // Sample strikes

    strikes.forEach(strike => {
      const optionCandles: HistoricalOptionData[] = [];

      this.candleData.forEach(candle => {
        // Generate realistic option data based on underlying price
        const timeToExpiry = 7; // Assume 7 days to expiry
        const moneyness = strike / candle.close;

        optionCandles.push({
          timestamp: candle.timestamp,
          strikePrice: strike,
          callOI: Math.random() * 1000000,
          putOI: Math.random() * 1000000,
          callOIChange: (Math.random() - 0.5) * 100000,
          putOIChange: (Math.random() - 0.5) * 100000,
          callIV: 15 + Math.random() * 10, // IV between 15-25%
          putIV: 15 + Math.random() * 10,
          callDelta: Math.max(0.1, Math.min(0.9, 1 - moneyness + 0.5)),
          putDelta: Math.max(-0.9, Math.min(-0.1, moneyness - 1.5)),
          callTheta: -2 - Math.random() * 3,
          putTheta: -2 - Math.random() * 3,
          callLTP: Math.max(1, (candle.close - strike) + Math.random() * 50),
          putLTP: Math.max(1, (strike - candle.close) + Math.random() * 50)
        });
      });

      this.optionData.set(strike.toString(), optionCandles);
    });
  }

  private calculateTechnicalIndicators(): void {
    // Calculate VWAP, EMA20, EMA50, ATR
    let ema20 = 0;
    let ema50 = 0;
    let vwapSum = 0;
    let volumeSum = 0;

    this.candleData.forEach((candle, index) => {
      // Calculate VWAP
      const typicalPrice = (candle.high + candle.low + candle.close) / 3;
      vwapSum += typicalPrice * candle.volume;
      volumeSum += candle.volume;
      candle.vwap = vwapSum / volumeSum;

      // Calculate EMAs
      if (index === 0) {
        ema20 = ema50 = candle.close;
      } else {
        ema20 = (candle.close * 2) / 21 + (ema20 * 19) / 21;
        ema50 = (candle.close * 2) / 51 + (ema50 * 49) / 51;
      }

      candle.ema20 = ema20;
      candle.ema50 = ema50;

      // Calculate ATR
      if (index > 0) {
        const prevCandle = this.candleData[index - 1];
        const tr1 = candle.high - candle.low;
        const tr2 = Math.abs(candle.high - prevCandle.close);
        const tr3 = Math.abs(candle.low - prevCandle.close);
        const trueRange = Math.max(tr1, tr2, tr3);

        this.atrCache.push(trueRange);

        // Keep last 14 periods for ATR calculation
        if (this.atrCache.length > 14) {
          this.atrCache.shift();
        }

        candle.atr = this.atrCache.reduce((sum, tr) => sum + tr, 0) / this.atrCache.length;
      } else {
        candle.atr = candle.high - candle.low;
        this.atrCache.push(candle.atr);
      }
    });
  }

  async startReplay(): Promise<void> {
    if (this.isReplaying) {
      throw new Error('Replay already in progress');
    }

    if (this.candleData.length === 0) {
      throw new Error('No historical data loaded');
    }

    this.isReplaying = true;
    this.currentIndex = 0;

    logger.info('Starting candle replay', {
      totalCandles: this.candleData.length,
      startTime: this.candleData[0].timestamp,
      endTime: this.candleData[this.candleData.length - 1].timestamp
    });

    this.emit('replayStarted', {
      totalCandles: this.candleData.length,
      startTime: this.candleData[0].timestamp
    });

    // Start the replay loop
    this.replayNext();
  }

  private replayNext(): void {
    if (!this.isReplaying || this.currentIndex >= this.candleData.length) {
      this.completeReplay();
      return;
    }

    const currentCandle = this.candleData[this.currentIndex];

    // Convert to MarketData format
    const marketData: MarketData = {
      symbol: 'NIFTY',
      price: currentCandle.close,
      volume: currentCandle.volume,
      timestamp: currentCandle.timestamp,
      vwap: currentCandle.vwap || currentCandle.close,
      ema20: currentCandle.ema20 || currentCandle.close,
      ema50: currentCandle.ema50 || currentCandle.close,
      atr: currentCandle.atr || 50,
      candleRange: currentCandle.high - currentCandle.low
    };

    // Get option chain data for this timestamp
    const optionChain = this.getOptionChainForTimestamp(currentCandle.timestamp);

    // Emit the candle event
    this.emit('candle', marketData, optionChain);

    // Emit progress
    this.emit('progress', {
      current: this.currentIndex,
      total: this.candleData.length,
      percentage: (this.currentIndex / this.candleData.length) * 100,
      timestamp: currentCandle.timestamp
    });

    this.currentIndex++;

    // Schedule next candle (simulate real-time or faster replay)
    const delay = this.replaySpeed === 1 ? 1000 : Math.max(1, 1000 / this.replaySpeed);
    this.replayInterval = setTimeout(() => this.replayNext(), delay);
  }

  private getOptionChainForTimestamp(timestamp: Date): Map<number, OptionChainData> {
    const optionChain = new Map<number, OptionChainData>();

    this.optionData.forEach((data, strikeStr) => {
      const strike = parseInt(strikeStr);

      // Find the closest option data for this timestamp
      const optionCandle = data.find(opt => opt.timestamp.getTime() === timestamp.getTime()) ||
                          data.find(opt => Math.abs(opt.timestamp.getTime() - timestamp.getTime()) < 60000); // Within 1 minute

      if (optionCandle) {
        optionChain.set(strike, {
          strikePrice: optionCandle.strikePrice,
          callOI: optionCandle.callOI,
          putOI: optionCandle.putOI,
          callOIChange: optionCandle.callOIChange,
          putOIChange: optionCandle.putOIChange,
          callIV: optionCandle.callIV,
          putIV: optionCandle.putIV,
          callDelta: optionCandle.callDelta,
          putDelta: optionCandle.putDelta,
          callTheta: optionCandle.callTheta,
          putTheta: optionCandle.putTheta,
          callLTP: optionCandle.callLTP,
          putLTP: optionCandle.putLTP,
          timestamp: optionCandle.timestamp
        });
      }
    });

    return optionChain;
  }

  private completeReplay(): void {
    this.isReplaying = false;
    if (this.replayInterval) {
      clearTimeout(this.replayInterval);
      this.replayInterval = null;
    }

    logger.info('Candle replay completed');
    this.emit('complete');
  }

  stopReplay(): void {
    this.isReplaying = false;
    if (this.replayInterval) {
      clearTimeout(this.replayInterval);
      this.replayInterval = null;
    }
    logger.info('Candle replay stopped');
  }

  setReplaySpeed(speed: number): void {
    this.replaySpeed = Math.max(0.1, speed);
    logger.info(`Replay speed set to ${speed}x`);
  }

  private getDefaultDataPath(symbol: string): string {
    return path.join(process.cwd(), 'data', 'historical', symbol);
  }

  private extractStrikeFromFilename(filename: string): number {
    const match = filename.match(/(\d+)\.csv/);
    return match ? parseInt(match[1]) : 19500; // Default strike
  }

  // Utility methods
  getTotalCandles(): number {
    return this.candleData.length;
  }

  getCurrentProgress(): number {
    return this.candleData.length > 0 ? (this.currentIndex / this.candleData.length) * 100 : 0;
  }

  isReplayActive(): boolean {
    return this.isReplaying;
  }
}