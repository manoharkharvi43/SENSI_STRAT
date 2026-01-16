import { EventEmitter } from 'events';
import { MarketData, OptionChainData } from '../../shared/models/market.model';
import { FreeMarketDataService } from './free-market-data.service';
import { logger } from '../../shared/utils/logger';

export class MarketDataService extends EventEmitter {
  private marketData: MarketData | null = null;
  private optionChain: Map<number, OptionChainData> = new Map();
  private isConnected: boolean = false;
  private freeMarketData: FreeMarketDataService = new FreeMarketDataService();

  constructor() {
    super();
  }

  async initialize(): Promise<void> {
    try {
      await this.freeMarketData.initialize();
      await this.connectToDataProvider();
      this.setupDataListeners();
      logger.info('Market Data Service initialized with free APIs');
    } catch (error) {
      logger.error('Failed to initialize Market Data Service:', error);
      throw error;
    }
  }

  private async connectToDataProvider(): Promise<void> {
    this.isConnected = true;
    this.startLiveDataFeed();
  }

  private setupDataListeners(): void {
    this.freeMarketData.on('marketData', this.handleMarketDataUpdate.bind(this));
    this.freeMarketData.on('optionChain', this.handleOptionChainUpdate.bind(this));
  }

  private startLiveDataFeed(): void {
    // Start real-time data from free APIs
    this.freeMarketData.startRealTimeData(['NIFTY50', 'BANKNIFTY'], 2000);
    logger.info('Started live data feed using free APIs');
  }

  // Event handlers for free API data
  private handleMarketDataUpdate(data: MarketData): void {
    this.marketData = data;
    this.emit('marketDataUpdate', data);
    logger.debug('Live market data updated:', { symbol: data.symbol, price: data.price });
  }

  private handleOptionChainUpdate(optionChain: Map<number, OptionChainData>): void {
    this.optionChain = optionChain;
    this.emit('optionChainUpdate', optionChain);
    logger.debug('Live option chain updated:', { strikes: optionChain.size });
  }


  public getCurrentMarketData(): MarketData | null {
    return this.marketData;
  }

  public getOptionChain(): Map<number, OptionChainData> {
    return this.optionChain;
  }

  public getOptionData(strike: number): OptionChainData | undefined {
    return this.optionChain.get(strike);
  }

  public async disconnect(): Promise<void> {
    this.isConnected = false;
    await this.freeMarketData.shutdown();
    logger.info('Market Data Service disconnected');
  }

  // Additional methods for accessing free market data service
  public async getHistoricalData(
    symbol: string,
    startDate: Date,
    endDate: Date,
    interval: '1m' | '5m' | '15m' | '1h' | '1d' = '1m'
  ) {
    return this.freeMarketData.fetchHistoricalData(symbol, startDate, endDate, interval);
  }

  public async fetchLiveQuote(symbol: string) {
    const data = await this.freeMarketData.fetchLiveData([symbol]);
    return data.length > 0 ? data[0] : null;
  }
}