export interface BacktestConfig {
  startDate: Date;
  endDate: Date;
  initialCapital: number;
  positionSize: number;
  maxConcurrentTrades: number;
  enabledStrategies: string[];
  minConfidence?: 'A' | 'B' | 'C';
  slippageModel: SlippageConfig;
  commissionModel: CommissionConfig;
  riskManagement: RiskManagementConfig;
  dataSource: DataSourceConfig;
}

export interface SlippageConfig {
  type: 'FIXED' | 'PERCENTAGE' | 'VARIABLE';
  value: number; // basis points for percentage, absolute value for fixed
  minSlippage?: number;
  maxSlippage?: number;
}

export interface CommissionConfig {
  brokerType: 'ZERODHA' | 'ANGELONE' | 'UPSTOX' | 'CUSTOM';
  perTradeFee: number;
  percentageFee: number;
  gst: number;
  stt: number;
  stampDuty: number;
}

export interface RiskManagementConfig {
  stopLossPercentage: number;
  trailingStopLoss: boolean;
  trailingStopPercentage?: number;
  maxDailyLoss: number;
  maxDrawdown: number;
  timeBasedExit: TimeBasedExitConfig;
}

export interface TimeBasedExitConfig {
  enabled: boolean;
  exitTime: string; // "14:30" format
  forceExit: boolean;
}

export interface DataSourceConfig {
  symbol: string;
  dataPath?: string; // Path to historical data files
  includeOptionChain: boolean;
  timeframe: '1m' | '5m' | '15m' | '1h' | '1d';
}

export interface BacktestResult {
  config: BacktestConfig;
  trades: Trade[];
  metrics: PerformanceMetrics;
  equity: number;
  startEquity: number;
  maxDrawdown: number;
  completedAt: Date;
}

export interface Trade {
  id: string;
  signalId: string;
  strategy: string;
  direction: 'CALL' | 'PUT';
  strikePrice: number;
  entryTime: Date;
  exitTime?: Date;
  entryPrice: number;
  exitPrice?: number;
  quantity: number;
  pnl?: number;
  pnlPercentage?: number;
  fees: number;
  slippage: number;
  exitReason?: ExitReason;
  metadata: TradeMetadata;
}

export interface TradeMetadata {
  marketRegime: string;
  confidence: string;
  entryVwap: number;
  entryVolume: number;
  entryATR: number;
  iv: number;
  delta: number;
  theta: number;
  maxProfit?: number;
  maxLoss?: number;
  holdingPeriod?: number; // minutes
}

export enum ExitReason {
  STOP_LOSS = 'STOP_LOSS',
  TRAILING_STOP = 'TRAILING_STOP',
  TIME_BASED = 'TIME_BASED',
  SIGNAL_REVERSAL = 'SIGNAL_REVERSAL',
  FORCE_EXIT = 'FORCE_EXIT',
  MAX_LOSS = 'MAX_LOSS'
}

export interface PerformanceMetrics {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  avgRiskRewardRatio: number;
  expectancy: number;
  totalReturn: number;
  totalReturnPercentage: number;
  maxDrawdown: number;
  maxDrawdownPercentage: number;
  sharpeRatio: number;
  calmarRatio: number;
  profitFactor: number;
  averageHoldingPeriod: number;
  tradingDays: number;
  tradesPerDay: number;
  timeOfDayAnalysis: TimeOfDayPerformance[];
  strategyBreakdown: StrategyPerformance[];
  monthlyReturns: MonthlyReturn[];
  drawdownPeriods: DrawdownPeriod[];
}

export interface TimeOfDayPerformance {
  hour: number;
  trades: number;
  winRate: number;
  avgReturn: number;
  totalPnL: number;
}

export interface StrategyPerformance {
  strategyName: string;
  trades: number;
  winRate: number;
  totalPnL: number;
  avgReturn: number;
  maxDrawdown: number;
  sharpeRatio: number;
}

export interface MonthlyReturn {
  month: string;
  year: number;
  return: number;
  returnPercentage: number;
  trades: number;
  winRate: number;
}

export interface DrawdownPeriod {
  startDate: Date;
  endDate: Date;
  duration: number; // days
  maxDrawdown: number;
  maxDrawdownPercentage: number;
  recovery: boolean;
  recoveryDate?: Date;
}

export interface BacktestProgress {
  currentDate: Date;
  processedCandles: number;
  totalCandles: number;
  progressPercentage: number;
  currentEquity: number;
  currentDrawdown: number;
  tradesExecuted: number;
  elapsedTime: number; // milliseconds
  estimatedTimeRemaining: number; // milliseconds
}

export interface EquityCurvePoint {
  timestamp: Date;
  equity: number;
  drawdown: number;
  cumulativeReturn: number;
  trades: number;
}

export interface SignalPerformance {
  signalId: string;
  strategy: string;
  confidence: string;
  direction: 'CALL' | 'PUT';
  signalTime: Date;
  entryTime?: Date;
  exitTime?: Date;
  pnl?: number;
  executed: boolean;
  exitReason?: ExitReason;
}

export interface RiskMetrics {
  valueAtRisk95: number;
  valueAtRisk99: number;
  conditionalValueAtRisk: number;
  maxConsecutiveLosses: number;
  maxConsecutiveWins: number;
  downDeviationAnnualized: number;
  sortinoRatio: number;
  sterlingRatio: number;
}