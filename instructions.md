✅ PROMPT 1 — BACKTESTING & REPLAY ENGINE

You are a quantitative trading systems engineer.
I already have a rule-based intraday trading assistant for NIFTY options using VWAP, EMA, volume, ATR and OI.
Now I want a full backtesting and replay engine to validate strategies before live usage.

OBJECTIVES

Replay historical intraday data candle-by-candle

Run exact same strategy logic as live engine

Log signals, entries, exits, and PnL

DATA INPUT

1-minute OHLCV candles for NIFTY

Historical VWAP and EMA (or recomputed)

Historical option chain snapshots (OI, IV, delta, theta) if available

REQUIRED FEATURES

Event-Driven Candle Replay System
Simulate live feed by iterating candles in time order and triggering strategy evaluation on each step.

Signal & Trade Simulator

Entry based on signal zones

Slippage model

Fixed % SL and trailing logic

Multi-Strategy Testing
Allow enabling/disabling strategies independently and compare results.

Performance Metrics
Compute:

Win rate

Avg R:R

Expectancy

Max drawdown

Time-of-day performance

Visualization Suggestions
Suggest charts for:

Equity curve

Signal markers on price chart

Regime classification timeline

OUTPUT

Provide:

Architecture

Data flow

Pseudo-code

Folder structure

Metrics formulas

Design it so same engine can be used for both backtest and live trading.
