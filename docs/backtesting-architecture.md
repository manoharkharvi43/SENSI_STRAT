# Backtesting Engine Architecture

## Overview

The SENSI-STRAT backtesting engine is designed to provide comprehensive historical validation of trading strategies before live deployment. It uses the same strategy logic as the live trading system, ensuring accurate backtesting results.

## Architecture Components

### 1. Backtesting Engine Service
- **Main orchestrator** for the entire backtesting process
- Manages the candle replay, strategy execution, and trade simulation
- Provides real-time progress updates via WebSocket
- Generates comprehensive performance reports

### 2. Candle Replay Service
- **Event-driven candle-by-candle replay** of historical data
- Supports multiple data sources (CSV files, APIs)
- Calculates technical indicators (VWAP, EMA, ATR) in real-time
- Simulates live market conditions with accurate timestamps

### 3. Trade Simulator
- **Realistic trade execution** with slippage and commission models
- Supports multiple Indian brokers (Zerodha, Angel One, Upstox)
- Implements various exit strategies (stop-loss, trailing stops, time-based)
- Tracks position sizing and risk management

### 4. Performance Analyzer
- **Comprehensive metrics calculation** including:
  - Win rate, Risk-reward ratio, Expectancy
  - Sharpe ratio, Calmar ratio, Sortino ratio
  - Maximum drawdown analysis
  - Time-of-day performance breakdown
  - Strategy-wise performance comparison

## Data Flow

```
Historical Data → Candle Replay → Strategy Engine → Signal Generation → Trade Simulation → Performance Analysis
     ↓              ↓                ↓                ↓                    ↓                     ↓
CSV/API Files → Technical Indicators → Market Regime → Entry/Exit Logic → P&L Calculation → Metrics & Reports
```

## Key Features

### Event-Driven Design
- Processes market data candle-by-candle in chronological order
- Triggers strategy evaluation on each time step
- Maintains state consistency throughout the backtest

### Strategy Compatibility
- Uses identical strategy logic as live trading system
- Supports all existing strategies:
  - VWAP Pullback Continuation
  - Volume-Confirmed Breakouts
  - Trap Detection

### Realistic Simulation
- **Slippage Models**: Fixed, percentage-based, or variable slippage
- **Commission Structure**: Accurate Indian broker fees including STT, GST, stamp duty
- **Risk Management**: Stop-loss, trailing stops, position sizing, time-based exits

### Multi-Strategy Testing
- Run single strategy or combination of strategies
- Compare performance across different strategy combinations
- Independent strategy performance analysis

## API Endpoints

### POST `/api/backtest/run`
Run a new backtest with configuration:
```json
{
  "startDate": "2024-01-01",
  "endDate": "2024-01-31",
  "initialCapital": 100000,
  "positionSize": 10000,
  "maxConcurrentTrades": 3,
  "enabledStrategies": ["VWAP Pullback Continuation"],
  "slippageModel": { "type": "PERCENTAGE", "value": 10 },
  "riskManagement": {
    "stopLossPercentage": 20,
    "timeBasedExit": { "enabled": true, "exitTime": "15:00" }
  }
}
```

### GET `/api/backtest/status`
Get current backtest status and progress

### POST `/api/backtest/stop`
Stop running backtest

### POST `/api/backtest/compare-strategies`
Compare multiple strategy combinations

### GET `/api/backtest/templates`
Get pre-configured backtest templates

## Performance Metrics

### Core Metrics
- **Total Return**: Absolute and percentage returns
- **Win Rate**: Percentage of profitable trades
- **Risk-Reward Ratio**: Average win vs average loss
- **Expectancy**: Expected value per trade
- **Maximum Drawdown**: Peak-to-trough decline

### Risk Metrics
- **Sharpe Ratio**: Risk-adjusted returns
- **Sortino Ratio**: Downside deviation adjusted returns
- **Calmar Ratio**: Return vs maximum drawdown
- **Value at Risk**: 95th and 99th percentile risk
- **Profit Factor**: Gross profit vs gross loss

### Analysis Dimensions
- **Time-of-Day Performance**: Hourly breakdown
- **Strategy Breakdown**: Individual strategy performance
- **Monthly Returns**: Month-wise analysis
- **Drawdown Periods**: Duration and recovery analysis

## Visualization Features

### Frontend Dashboard
- **Real-time Progress**: Live backtest progress with ETA
- **Interactive Charts**: Equity curve, drawdown, hourly performance
- **Strategy Comparison**: Side-by-side strategy performance
- **Quick Templates**: Pre-configured test scenarios

### Export Options
- **PDF Reports**: Comprehensive performance reports
- **CSV Data**: Trade-by-trade results
- **Charts**: Downloadable performance visualizations

## Usage Examples

### Quick Test (1 Week)
```javascript
const config = {
  startDate: new Date('2024-01-15'),
  endDate: new Date('2024-01-22'),
  initialCapital: 100000,
  positionSize: 10000,
  enabledStrategies: ['VWAP Pullback Continuation']
};
```

### Strategy Comparison (2 Weeks)
```javascript
const strategies = [
  ['VWAP Pullback Continuation'],
  ['Breakout'],
  ['VWAP Pullback Continuation', 'Breakout']
];
```

### Monthly Analysis
```javascript
const config = {
  startDate: new Date('2024-01-01'),
  endDate: new Date('2024-01-31'),
  initialCapital: 200000,
  positionSize: 15000,
  maxConcurrentTrades: 5,
  enabledStrategies: ['VWAP Pullback Continuation', 'Breakout', 'Trap Detection']
};
```

## Data Requirements

### NIFTY Data (1-minute OHLCV)
- Timestamp, Open, High, Low, Close, Volume
- Minimum 1 week of data for meaningful results
- Data validation and gap detection

### Option Chain Data (Optional)
- Strike prices, Open Interest, Implied Volatility
- Greeks (Delta, Theta, Gamma, Vega)
- Last Traded Price for both Calls and Puts

### Sample Data Format
```csv
timestamp,open,high,low,close,volume
2024-01-15 09:15:00,19500.50,19520.25,19495.00,19515.75,1250000
2024-01-15 09:16:00,19515.75,19530.00,19510.50,19525.25,980000
```

## Future Enhancements

### Machine Learning Integration
- Pattern recognition for signal improvement
- Adaptive parameter optimization
- Market regime prediction

### Advanced Features
- Multi-timeframe backtesting
- Options Greeks-based strategies
- Portfolio-level risk management
- Monte Carlo simulation

### Data Enhancements
- Real-time data feed integration
- Multiple asset class support
- Alternative data sources (news, sentiment)

## Getting Started

1. **Setup Historical Data**: Place CSV files in `data/historical/NIFTY/`
2. **Configure Backtest**: Use the frontend dashboard or API
3. **Run Backtest**: Monitor progress via WebSocket updates
4. **Analyze Results**: Review comprehensive performance metrics
5. **Optimize Strategies**: Adjust parameters based on results

The backtesting engine provides a robust foundation for strategy validation, enabling confident deployment of trading algorithms in live markets.