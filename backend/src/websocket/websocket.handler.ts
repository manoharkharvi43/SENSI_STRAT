import { Server as SocketIOServer, Socket } from 'socket.io';
import { MarketDataService } from '../services/market-data/market-data.service';
import { StrategyEngineService } from '../services/strategy-engine/strategy-engine.service';
import { RiskManagerService } from '../services/risk-manager/risk-manager.service';
import { SignalProcessorService } from '../services/signal-processor/signal-processor.service';
import { logger } from '../shared/utils/logger';

export class WebSocketHandler {
  private io: SocketIOServer;
  private marketDataService: MarketDataService;
  private strategyEngineService: StrategyEngineService;
  private riskManagerService: RiskManagerService;
  private signalProcessorService: SignalProcessorService;
  private connectedClients: Set<string> = new Set();

  constructor(
    io: SocketIOServer,
    marketDataService: MarketDataService,
    strategyEngineService: StrategyEngineService,
    riskManagerService: RiskManagerService,
    signalProcessorService: SignalProcessorService
  ) {
    this.io = io;
    this.marketDataService = marketDataService;
    this.strategyEngineService = strategyEngineService;
    this.riskManagerService = riskManagerService;
    this.signalProcessorService = signalProcessorService;

    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    this.marketDataService.on('marketDataUpdate', this.handleMarketDataUpdate.bind(this));
    this.marketDataService.on('optionChainUpdate', this.handleOptionChainUpdate.bind(this));
    this.strategyEngineService.on('regimeUpdate', this.handleRegimeUpdate.bind(this));
    this.strategyEngineService.on('setupsUpdate', this.handleSetupsUpdate.bind(this));
    this.signalProcessorService.on('newSignal', this.handleNewSignal.bind(this));
    this.riskManagerService.on('riskWarning', this.handleRiskWarning.bind(this));
  }

  public handleConnection(socket: Socket): void {
    this.connectedClients.add(socket.id);

    logger.info('Client connected:', { socketId: socket.id, totalClients: this.connectedClients.size });

    this.sendInitialData(socket);

    socket.on('subscribe', (channel: string) => {
      this.handleSubscription(socket, channel);
    });

    socket.on('unsubscribe', (channel: string) => {
      this.handleUnsubscription(socket, channel);
    });

    socket.on('getActiveSignals', () => {
      this.sendActiveSignals(socket);
    });

    socket.on('getCurrentRegime', () => {
      this.sendCurrentRegime(socket);
    });

    socket.on('disconnect', () => {
      this.handleDisconnection(socket);
    });
  }

  private async sendInitialData(socket: Socket): Promise<void> {
    try {
      const marketData = this.marketDataService.getCurrentMarketData();
      if (marketData) {
        socket.emit('marketData', marketData);
      }

      const optionChain = this.marketDataService.getOptionChain();
      if (optionChain.size > 0) {
        socket.emit('optionChain', Array.from(optionChain.entries()));
      }

      const currentRegime = this.strategyEngineService.getCurrentMarketRegime();
      if (currentRegime) {
        socket.emit('marketRegime', currentRegime);
      }

      const activeSignals = this.signalProcessorService.getActiveSignals();
      socket.emit('activeSignals', activeSignals);

      const riskWarnings = this.riskManagerService.getActiveWarnings();
      socket.emit('riskWarnings', riskWarnings);

    } catch (error) {
      logger.error('Error sending initial data:', error);
    }
  }

  private handleSubscription(socket: Socket, channel: string): void {
    socket.join(channel);
    logger.debug('Client subscribed to channel:', { socketId: socket.id, channel });
  }

  private handleUnsubscription(socket: Socket, channel: string): void {
    socket.leave(channel);
    logger.debug('Client unsubscribed from channel:', { socketId: socket.id, channel });
  }

  private sendActiveSignals(socket: Socket): void {
    const activeSignals = this.signalProcessorService.getActiveSignals();
    socket.emit('activeSignals', activeSignals);
  }

  private sendCurrentRegime(socket: Socket): void {
    const currentRegime = this.strategyEngineService.getCurrentMarketRegime();
    socket.emit('marketRegime', currentRegime);
  }

  private handleDisconnection(socket: Socket): void {
    this.connectedClients.delete(socket.id);
    logger.info('Client disconnected:', { socketId: socket.id, totalClients: this.connectedClients.size });
  }

  private handleMarketDataUpdate(marketData: any): void {
    this.io.emit('marketData', marketData);

    this.processMarketUpdate(marketData);
  }

  private handleOptionChainUpdate(optionChain: Map<number, any>): void {
    this.io.emit('optionChain', Array.from(optionChain.entries()));
  }

  private handleRegimeUpdate(regime: any): void {
    this.io.emit('marketRegime', regime);
  }

  private handleSetupsUpdate(setups: any[]): void {
    this.io.emit('strategySetups', setups);
  }

  private handleNewSignal(signal: any): void {
    this.io.emit('newSignal', signal);
  }

  private handleRiskWarning(warning: any): void {
    this.io.emit('riskWarning', warning);
  }

  private async processMarketUpdate(marketData: any): Promise<void> {
    try {
      const optionChain = this.marketDataService.getOptionChain();

      await this.strategyEngineService.processMarketData(marketData, optionChain);

      const signals = await this.strategyEngineService.generateSignals();

      for (const signal of signals) {
        const isAllowed = await this.riskManagerService.validateSignal(signal, marketData);

        if (isAllowed) {
          await this.signalProcessorService.processSignal(signal, marketData);
        }
      }

    } catch (error) {
      logger.error('Error processing market update:', error);
    }
  }

  public getConnectedClients(): number {
    return this.connectedClients.size;
  }

  public broadcastToAll(event: string, data: any): void {
    this.io.emit(event, data);
  }

  public broadcastToChannel(channel: string, event: string, data: any): void {
    this.io.to(channel).emit(event, data);
  }
}