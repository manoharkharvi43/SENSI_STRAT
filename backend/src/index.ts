import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import dotenv from 'dotenv';
import { logger } from './shared/utils/logger';
import { MarketDataService } from './services/market-data/market-data.service';
import { StrategyEngineService } from './services/strategy-engine/strategy-engine.service';
import { RiskManagerService } from './services/risk-manager/risk-manager.service';
import { SignalProcessorService } from './services/signal-processor/signal-processor.service';
import { BacktestingEngineService } from './services/backtesting/backtesting-engine.service';
import { BacktestApiController } from './services/backtesting/backtest-api.controller';
import { WebSocketHandler } from './websocket/websocket.handler';

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:4040",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 8000;

app.use(helmet());
app.use(compression());
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:4040",
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const marketDataService = new MarketDataService();
const strategyEngineService = new StrategyEngineService();
const riskManagerService = new RiskManagerService();
const signalProcessorService = new SignalProcessorService();
const backtestingEngineService = new BacktestingEngineService();
const backtestApiController = new BacktestApiController();

const websocketHandler = new WebSocketHandler(
  io,
  marketDataService,
  strategyEngineService,
  riskManagerService,
  signalProcessorService
);

// Setup WebSocket handlers for backtesting
backtestApiController.setupWebSocketHandlers(io);

app.get('/health', (_, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    services: {
      marketData: 'active',
      strategyEngine: 'active',
      riskManager: 'active',
      signalProcessor: 'active',
      backtesting: 'active'
    }
  });
});

app.get('/api/signals', async (_, res) => {
  try {
    const signals = await signalProcessorService.getActiveSignals();
    res.json(signals);
  } catch (error) {
    logger.error('Error fetching signals:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/market-regime', async (_, res) => {
  try {
    const regime = await strategyEngineService.getCurrentMarketRegime();
    res.json(regime);
  } catch (error) {
    logger.error('Error fetching market regime:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Backtesting API routes
app.post('/api/backtest/run', (req, res) => backtestApiController.runBacktest(req, res));
app.get('/api/backtest/status', (req, res) => backtestApiController.getBacktestStatus(req, res));
app.post('/api/backtest/stop', (req, res) => backtestApiController.stopBacktest(req, res));
app.post('/api/backtest/compare-strategies', (req, res) => backtestApiController.runStrategyComparison(req, res));
app.get('/api/backtest/templates', (req, res) => backtestApiController.getBacktestTemplates(req, res));

io.on('connection', (socket) => {
  websocketHandler.handleConnection(socket);
});

async function startServices() {
  try {
    await marketDataService.initialize();
    await strategyEngineService.initialize();
    await riskManagerService.initialize();
    await signalProcessorService.initialize();
    await backtestingEngineService.initialize();

    logger.info('All services initialized successfully');
  } catch (error) {
    logger.error('Error initializing services:', error);
    process.exit(1);
  }
}

server.listen(PORT, async () => {
  logger.info(`Server running on port ${PORT}`);
  await startServices();
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    logger.info('Process terminated');
  });
});