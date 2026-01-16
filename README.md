# SENSI-STRAT - Advanced Trading Assistant

A comprehensive intraday trading assistant for Indian index options (NIFTY), designed to analyze live market data and suggest optimal trading strategies based on current market regimes.

## 🎯 Features

### Core Functionality
- **Market Regime Classification**: Automatically classifies market into trend/momentum, range/low volatility, or breakout/volatility expansion
- **Strategy Selection Engine**: Modular strategy system with VWAP pullback, breakout detection, and trap identification
- **OI-Based Context**: Uses option chain data to identify support/resistance levels and confirm breakouts
- **Strike Selection Engine**: Recommends optimal strike types based on market conditions
- **Theta & Risk Filter**: Advanced risk management with time decay and volatility warnings
- **Signal Confidence Scoring**: Grades signals A/B/C based on multiple confirmation factors

### Technical Architecture
- **Frontend**: Next.js 14 with TypeScript, Tailwind CSS, and shadcn/ui components
- **Backend**: Node.js microservices with WebSocket real-time data
- **State Management**: Zustand for client-side state
- **Real-time Communication**: Socket.IO for live market data streaming

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- Redis (optional, for caching)

### Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Configure your API keys in .env
npm run dev
```

### Frontend Setup
```bash
cd frontend
npm install
cp .env.local.example .env.local
# Configure backend URL in .env.local
npm run dev
```

### Access the Application
- Frontend: http://localhost:4040
- Backend API: http://localhost:8000

## 📊 Market Regime Classification

### Trend + Momentum
- **Indicators**: VWAP slope > 0.3%, EMA alignment, volume > 1.5x average
- **Strategies**: VWAP pullback continuation
- **Strike Selection**: ATM for high momentum, ITM-1 for moderate

### Range / Low Volatility
- **Indicators**: Distance from VWAP < 0.2%, ATR declining < 5%
- **Strategies**: Trap detection (fake breakouts)
- **Strike Selection**: ITM-2 to reduce theta decay

### Breakout / Volatility Expansion
- **Indicators**: ATR trend > 15%, volume > 2x average, distance from VWAP > 0.5%
- **Strategies**: Volume-confirmed breakouts
- **Strike Selection**: ATM for maximum delta exposure

## 🔧 Strategy Logic

### VWAP Pullback Strategy
```typescript
// Conditions checked:
- Price within 0.3% of VWAP (pullback)
- EMA20 > EMA50 (trend alignment)
- Price above EMA20 (uptrend confirmation)
- Volume > 1.2x average (confirmation)
- VWAP slope > 0.1% (trending)
```

### Breakout Strategy
```typescript
// Conditions checked:
- Volume > 1.5x average (high volume)
- ATR expansion > 10% (volatility increase)
- OI unwinding confirmation > 60%
- Strong candle formation (range/ATR > 0.7)
```

### Trap Detection Strategy
```typescript
// Conditions for fake breakouts:
- Volume mismatch (ATR high but volume low)
- OI vs price movement mismatch
- Quick reversal patterns
- Weak follow-through momentum
```

## ⚠️ Risk Management

### Automatic Risk Filters
- **Time-based**: Blocks trades after 1:30 PM (theta decay)
- **Candle Size**: Prevents trades on small candles (< 0.3 ATR)
- **ATR Trend**: Warns when volatility is declining
- **IV Conditions**: Detects potential IV crush scenarios

### Signal Confidence Grading
- **Grade A**: 80%+ confidence, all major conditions met
- **Grade B**: 60-79% confidence, most conditions met
- **Grade C**: Below 60%, suppressed from display

## 🎨 Frontend Components

### Dashboard Cards
- **Market Data Card**: Live price, volume, VWAP, EMAs, ATR
- **Market Regime Card**: Current regime with confidence and indicators
- **Risk Warnings Card**: Active warnings with severity levels
- **Signal Cards**: Trading signals with entry zones and reasoning

### Real-time Updates
- Live market data streaming via WebSocket
- Instant signal generation and updates
- Real-time risk warning notifications

## 📁 Project Structure

```
sensi-strat/
├── frontend/                 # Next.js frontend
│   ├── app/                 # App router pages
│   ├── components/          # UI components
│   │   ├── ui/             # shadcn/ui components
│   │   ├── dashboard/      # Dashboard components
│   │   └── signals/        # Signal components
│   ├── hooks/              # Custom React hooks
│   ├── lib/                # Utility functions
│   ├── stores/             # Zustand stores
│   └── types/              # TypeScript types
├── backend/                 # Node.js backend
│   ├── services/           # Microservices
│   │   ├── market-data/    # Market data ingestion
│   │   ├── strategy-engine/# Strategy processing
│   │   ├── risk-manager/   # Risk management
│   │   └── signal-processor/# Signal processing
│   ├── shared/             # Shared utilities
│   │   ├── models/         # Data models
│   │   └── utils/          # Helper functions
│   └── websocket/          # WebSocket handling
└── docs/                   # Documentation
```

## 🔮 Future Enhancements

### Machine Learning Integration
- Historical pattern recognition
- Predictive signal scoring
- Adaptive strategy parameters
- Market regime prediction

### Advanced Features
- Multi-timeframe analysis
- Options Greeks tracking
- Portfolio risk management
- Backtesting framework

## ⚖️ Legal Disclaimer

This trading assistant is for educational and informational purposes only. It does not constitute investment advice. All trading decisions are your own responsibility. Options trading involves substantial risk and is not suitable for all investors. Past performance does not guarantee future results.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details.

---

Built with ❤️ for the trading community in India.