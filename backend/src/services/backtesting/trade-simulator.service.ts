import { EventEmitter } from 'events';
import { MarketData, OptionChainData } from '../../shared/models/market.model';
import { TradingSignal } from '../../shared/models/signal.model';
import { Trade, BacktestConfig, ExitReason, SlippageConfig, CommissionConfig } from './models/backtest.model';
import { logger } from '../../shared/utils/logger';

export class TradeSimulator extends EventEmitter {
  private activeTrades: Map<string, Trade> = new Map();
  private tradeCounter: number = 0;
  private currentMarketData: MarketData | null = null;
  private currentOptionChain: Map<number, OptionChainData> | null = null;

  async executeSignal(signal: TradingSignal, config: BacktestConfig): Promise<Trade | null> {
    try {
      if (!this.currentMarketData || !this.currentOptionChain) {
        logger.warn('No current market data available for trade execution');
        return null;
      }

      // Determine strike price based on signal
      const strikePrice = this.determineStrikePrice(signal, this.currentMarketData);
      const optionData = this.currentOptionChain.get(strikePrice);

      if (!optionData) {
        logger.warn(`Option data not available for strike ${strikePrice}`);
        return null;
      }

      // Calculate entry price with slippage
      const basePrice = signal.direction === 'CALL' ? optionData.callLTP : optionData.putLTP;
      const slippage = this.calculateSlippage(basePrice, config.slippageModel);
      const entryPrice = basePrice + slippage;

      // Calculate position size
      const quantity = Math.floor(config.positionSize / entryPrice);
      if (quantity === 0) {
        logger.warn('Position size too small, no trade executed');
        return null;
      }

      // Calculate fees
      const fees = this.calculateFees(entryPrice, quantity, config.commissionModel);

      // Create trade object
      const trade: Trade = {
        id: `TRADE_${++this.tradeCounter}`,
        signalId: signal.id,
        strategy: signal.strategy,
        direction: signal.direction,
        strikePrice,
        entryTime: new Date(this.currentMarketData.timestamp),
        entryPrice,
        quantity,
        fees,
        slippage,
        metadata: {
          marketRegime: signal.marketRegime,
          confidence: signal.confidence,
          entryVwap: this.currentMarketData.vwap,
          entryVolume: this.currentMarketData.volume,
          entryATR: this.currentMarketData.atr,
          iv: signal.direction === 'CALL' ? optionData.callIV : optionData.putIV,
          delta: signal.direction === 'CALL' ? optionData.callDelta : optionData.putDelta,
          theta: signal.direction === 'CALL' ? optionData.callTheta : optionData.putTheta
        }
      };

      // Add to active trades
      this.activeTrades.set(trade.id, trade);

      logger.debug('Trade executed:', {
        tradeId: trade.id,
        signal: signal.id,
        direction: signal.direction,
        strike: strikePrice,
        entryPrice,
        quantity
      });

      this.emit('tradeExecuted', trade);
      return trade;

    } catch (error) {
      logger.error('Error executing trade:', error);
      return null;
    }
  }

  async updateTrades(marketData: MarketData, optionChain: Map<number, OptionChainData>): Promise<void> {
    this.currentMarketData = marketData;
    this.currentOptionChain = optionChain;

    const tradesToExit: string[] = [];

    for (const [tradeId, trade] of this.activeTrades) {
      const shouldExit = await this.checkExitConditions(trade, marketData, optionChain);

      if (shouldExit.exit) {
        await this.exitTrade(trade, shouldExit.reason!, shouldExit.exitPrice!);
        tradesToExit.push(tradeId);
      } else {
        // Update trade metrics
        await this.updateTradeMetrics(trade, marketData, optionChain);
      }
    }

    // Remove exited trades from active trades
    tradesToExit.forEach(tradeId => this.activeTrades.delete(tradeId));
  }

  private async checkExitConditions(
    trade: Trade,
    marketData: MarketData,
    optionChain: Map<number, OptionChainData>
  ): Promise<{ exit: boolean; reason?: ExitReason; exitPrice?: number }> {
    const optionData = optionChain.get(trade.strikePrice);
    if (!optionData) {
      return { exit: false };
    }

    const currentPrice = trade.direction === 'CALL' ? optionData.callLTP : optionData.putLTP;
    const currentPnL = this.calculateCurrentPnL(trade, currentPrice);
    const pnlPercentage = (currentPnL / (trade.entryPrice * trade.quantity)) * 100;

    // Time-based exit (e.g., 2:30 PM)
    const currentTime = marketData.timestamp.getHours() * 100 + marketData.timestamp.getMinutes();
    if (currentTime >= 1430) { // 2:30 PM
      return { exit: true, reason: ExitReason.TIME_BASED, exitPrice: currentPrice };
    }

    // Stop loss check
    if (pnlPercentage <= -20) { // 20% stop loss
      return { exit: true, reason: ExitReason.STOP_LOSS, exitPrice: currentPrice };
    }

    // Trailing stop loss (if trade is in profit)
    if (trade.metadata.maxProfit && pnlPercentage > 10) {
      const trailingStopLevel = trade.metadata.maxProfit * 0.5; // Trail at 50% of max profit
      if (pnlPercentage <= trailingStopLevel) {
        return { exit: true, reason: ExitReason.TRAILING_STOP, exitPrice: currentPrice };
      }
    }

    // Profit target (optional)
    if (pnlPercentage >= 50) { // 50% profit target
      return { exit: true, reason: ExitReason.FORCE_EXIT, exitPrice: currentPrice };
    }

    return { exit: false };
  }

  private async exitTrade(trade: Trade, reason: ExitReason, exitPrice: number): Promise<void> {
    if (!this.currentMarketData) return;

    const slippage = this.calculateSlippage(exitPrice, {
      type: 'PERCENTAGE',
      value: 5 // 5 basis points exit slippage
    });

    const finalExitPrice = exitPrice - slippage; // Negative slippage on exit
    const pnl = this.calculateCurrentPnL(trade, finalExitPrice);

    // Update trade with exit information
    trade.exitTime = new Date(this.currentMarketData.timestamp);
    trade.exitPrice = finalExitPrice;
    trade.exitReason = reason;
    trade.pnl = pnl;
    trade.pnlPercentage = (pnl / (trade.entryPrice * trade.quantity)) * 100;
    trade.slippage += slippage * trade.quantity;
    trade.metadata.holdingPeriod =
      (trade.exitTime.getTime() - trade.entryTime.getTime()) / (1000 * 60); // minutes

    logger.debug('Trade exited:', {
      tradeId: trade.id,
      reason,
      pnl: trade.pnl,
      pnlPercentage: trade.pnlPercentage,
      holdingPeriod: trade.metadata.holdingPeriod
    });

    this.emit('tradeExited', trade);
  }

  private async updateTradeMetrics(
    trade: Trade,
    marketData: MarketData,
    optionChain: Map<number, OptionChainData>
  ): Promise<void> {
    const optionData = optionChain.get(trade.strikePrice);
    if (!optionData) return;

    const currentPrice = trade.direction === 'CALL' ? optionData.callLTP : optionData.putLTP;
    const currentPnL = this.calculateCurrentPnL(trade, currentPrice);
    const pnlPercentage = (currentPnL / (trade.entryPrice * trade.quantity)) * 100;

    // Track maximum profit and loss
    if (!trade.metadata.maxProfit || pnlPercentage > trade.metadata.maxProfit) {
      trade.metadata.maxProfit = pnlPercentage;
    }

    if (!trade.metadata.maxLoss || pnlPercentage < trade.metadata.maxLoss) {
      trade.metadata.maxLoss = pnlPercentage;
    }
  }

  private determineStrikePrice(signal: TradingSignal, marketData: MarketData): number {
    const currentPrice = marketData.price;
    const roundedPrice = Math.round(currentPrice / 50) * 50; // Round to nearest 50

    switch (signal.strikeType) {
      case 'ATM':
        return roundedPrice;
      case 'ITM_1':
        return signal.direction === 'CALL' ? roundedPrice - 50 : roundedPrice + 50;
      case 'ITM_2':
        return signal.direction === 'CALL' ? roundedPrice - 100 : roundedPrice + 100;
      case 'OTM_1':
        return signal.direction === 'CALL' ? roundedPrice + 50 : roundedPrice - 50;
      case 'OTM_2':
        return signal.direction === 'CALL' ? roundedPrice + 100 : roundedPrice - 100;
      default:
        return roundedPrice;
    }
  }

  private calculateSlippage(price: number, config: SlippageConfig): number {
    switch (config.type) {
      case 'FIXED':
        return config.value;
      case 'PERCENTAGE':
        return (price * config.value) / 10000; // basis points to percentage
      case 'VARIABLE':
        // Variable slippage based on volatility and volume
        const baseSlippage = (price * config.value) / 10000;
        const variabilityFactor = 0.5 + Math.random(); // 0.5 to 1.5 multiplier
        return Math.max(
          config.minSlippage || 0,
          Math.min(config.maxSlippage || price * 0.01, baseSlippage * variabilityFactor)
        );
      default:
        return 0;
    }
  }

  private calculateFees(price: number, quantity: number, config: CommissionConfig): number {
    let totalFees = 0;
    const turnover = price * quantity;

    // Base brokerage
    totalFees += config.perTradeFee;
    totalFees += (turnover * config.percentageFee) / 100;

    // STT (Securities Transaction Tax)
    totalFees += (turnover * config.stt) / 100;

    // GST on brokerage
    const brokerage = config.perTradeFee + (turnover * config.percentageFee) / 100;
    totalFees += (brokerage * config.gst) / 100;

    // Stamp duty
    totalFees += (turnover * config.stampDuty) / 100;

    return totalFees;
  }

  private calculateCurrentPnL(trade: Trade, currentPrice: number): number {
    const currentValue = currentPrice * trade.quantity;
    const entryValue = trade.entryPrice * trade.quantity;
    return currentValue - entryValue - trade.fees;
  }

  // Public methods for monitoring
  public getActiveTrades(): Trade[] {
    return Array.from(this.activeTrades.values());
  }

  public getTradeById(tradeId: string): Trade | undefined {
    return this.activeTrades.get(tradeId);
  }

  public getTotalPnL(): number {
    return Array.from(this.activeTrades.values())
      .reduce((total, trade) => {
        if (this.currentOptionChain) {
          const optionData = this.currentOptionChain.get(trade.strikePrice);
          if (optionData) {
            const currentPrice = trade.direction === 'CALL' ? optionData.callLTP : optionData.putLTP;
            return total + this.calculateCurrentPnL(trade, currentPrice);
          }
        }
        return total;
      }, 0);
  }

  public forceExitAllTrades(): void {
    if (!this.currentMarketData || !this.currentOptionChain) return;

    for (const [tradeId, trade] of this.activeTrades) {
      const optionData = this.currentOptionChain.get(trade.strikePrice);
      if (optionData) {
        const currentPrice = trade.direction === 'CALL' ? optionData.callLTP : optionData.putLTP;
        this.exitTrade(trade, ExitReason.FORCE_EXIT, currentPrice);
      }
    }

    this.activeTrades.clear();
  }

  public getTradeStatistics(): {
    activeTrades: number;
    totalValue: number;
    unrealizedPnL: number;
  } {
    const activeTrades = this.activeTrades.size;
    let totalValue = 0;
    let unrealizedPnL = 0;

    if (this.currentOptionChain) {
      for (const trade of this.activeTrades.values()) {
        const optionData = this.currentOptionChain.get(trade.strikePrice);
        if (optionData) {
          const currentPrice = trade.direction === 'CALL' ? optionData.callLTP : optionData.putLTP;
          totalValue += currentPrice * trade.quantity;
          unrealizedPnL += this.calculateCurrentPnL(trade, currentPrice);
        }
      }
    }

    return {
      activeTrades,
      totalValue,
      unrealizedPnL
    };
  }
}