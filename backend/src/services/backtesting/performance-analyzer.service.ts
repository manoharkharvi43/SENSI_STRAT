import {
  Trade,
  BacktestConfig,
  PerformanceMetrics,
  TimeOfDayPerformance,
  StrategyPerformance,
  MonthlyReturn,
  DrawdownPeriod,
  RiskMetrics,
  EquityCurvePoint
} from './models/backtest.model';
import { logger } from '../../shared/utils/logger';

export class PerformanceAnalyzer {
  calculateMetrics(trades: Trade[], config: BacktestConfig): PerformanceMetrics {
    const completedTrades = trades.filter(t => t.exitTime && t.pnl !== undefined);

    if (completedTrades.length === 0) {
      return this.getEmptyMetrics();
    }

    const winningTrades = completedTrades.filter(t => (t.pnl || 0) > 0);
    const losingTrades = completedTrades.filter(t => (t.pnl || 0) < 0);

    // Calculate basic metrics
    const totalReturn = completedTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
    const totalReturnPercentage = (totalReturn / config.initialCapital) * 100;
    const winRate = (winningTrades.length / completedTrades.length) * 100;

    // Calculate risk-reward ratio
    const avgWin = winningTrades.length > 0
      ? winningTrades.reduce((sum, t) => sum + (t.pnl || 0), 0) / winningTrades.length
      : 0;
    const avgLoss = losingTrades.length > 0
      ? Math.abs(losingTrades.reduce((sum, t) => sum + (t.pnl || 0), 0) / losingTrades.length)
      : 0;
    const avgRiskRewardRatio = avgLoss > 0 ? avgWin / avgLoss : 0;

    // Calculate expectancy
    const expectancy = (winRate / 100) * avgWin - ((100 - winRate) / 100) * avgLoss;

    // Calculate drawdown metrics
    const equityCurve = this.calculateEquityCurve(completedTrades, config.initialCapital);
    const drawdownMetrics = this.calculateDrawdownMetrics(equityCurve);

    // Calculate Sharpe ratio
    const returns = this.calculateDailyReturns(equityCurve);
    const sharpeRatio = this.calculateSharpeRatio(returns);

    // Calculate Calmar ratio
    const annualizedReturn = this.annualizeReturn(totalReturnPercentage, config.startDate, config.endDate);
    const calmarRatio = drawdownMetrics.maxDrawdownPercentage > 0
      ? annualizedReturn / drawdownMetrics.maxDrawdownPercentage
      : 0;

    // Calculate profit factor
    const grossProfit = winningTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
    const grossLoss = Math.abs(losingTrades.reduce((sum, t) => sum + (t.pnl || 0), 0));
    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : 0;

    // Calculate average holding period
    const avgHoldingPeriod = completedTrades.reduce((sum, t) =>
      sum + (t.metadata.holdingPeriod || 0), 0) / completedTrades.length;

    // Calculate trading days and trades per day
    const tradingDays = this.calculateTradingDays(config.startDate, config.endDate);
    const tradesPerDay = completedTrades.length / tradingDays;

    return {
      totalTrades: completedTrades.length,
      winningTrades: winningTrades.length,
      losingTrades: losingTrades.length,
      winRate,
      avgRiskRewardRatio,
      expectancy,
      totalReturn,
      totalReturnPercentage,
      maxDrawdown: drawdownMetrics.maxDrawdown,
      maxDrawdownPercentage: drawdownMetrics.maxDrawdownPercentage,
      sharpeRatio,
      calmarRatio,
      profitFactor,
      averageHoldingPeriod: avgHoldingPeriod,
      tradingDays,
      tradesPerDay,
      timeOfDayAnalysis: this.analyzeTimeOfDayPerformance(completedTrades),
      strategyBreakdown: this.analyzeStrategyPerformance(completedTrades),
      monthlyReturns: this.calculateMonthlyReturns(completedTrades),
      drawdownPeriods: this.identifyDrawdownPeriods(equityCurve)
    };
  }

  calculateRiskMetrics(trades: Trade[], config: BacktestConfig): RiskMetrics {
    const completedTrades = trades.filter(t => t.exitTime && t.pnl !== undefined);
    const returns = completedTrades.map(t => ((t.pnl || 0) / (t.entryPrice * t.quantity)) * 100);

    if (returns.length === 0) {
      return this.getEmptyRiskMetrics();
    }

    // Sort returns for percentile calculations
    const sortedReturns = returns.sort((a, b) => a - b);

    // Value at Risk calculations
    const var95Index = Math.floor(sortedReturns.length * 0.05);
    const var99Index = Math.floor(sortedReturns.length * 0.01);
    const valueAtRisk95 = sortedReturns[var95Index] || 0;
    const valueAtRisk99 = sortedReturns[var99Index] || 0;

    // Conditional Value at Risk (Expected Shortfall)
    const tailReturns95 = sortedReturns.slice(0, var95Index + 1);
    const conditionalValueAtRisk = tailReturns95.length > 0
      ? tailReturns95.reduce((sum, ret) => sum + ret, 0) / tailReturns95.length
      : 0;

    // Consecutive wins/losses
    const consecutiveStats = this.calculateConsecutiveStats(completedTrades);

    // Downside deviation and Sortino ratio
    const mean = returns.reduce((sum, ret) => sum + ret, 0) / returns.length;
    const downsideReturns = returns.filter(ret => ret < 0);
    const downDeviationSquared = downsideReturns.reduce((sum, ret) => sum + Math.pow(ret, 2), 0) / returns.length;
    const downDeviationAnnualized = Math.sqrt(downDeviationSquared * 252); // Annualized (assuming 252 trading days)

    const sortinoRatio = downDeviationAnnualized > 0 ? (mean * Math.sqrt(252)) / downDeviationAnnualized : 0;

    // Sterling ratio (similar to Calmar but uses average drawdown)
    const equityCurve = this.calculateEquityCurve(completedTrades, config.initialCapital);
    const avgDrawdown = this.calculateAverageDrawdown(equityCurve);
    const annualizedReturn = this.annualizeReturn(
      (completedTrades.reduce((sum, t) => sum + (t.pnl || 0), 0) / config.initialCapital) * 100,
      config.startDate,
      config.endDate
    );
    const sterlingRatio = avgDrawdown > 0 ? annualizedReturn / avgDrawdown : 0;

    return {
      valueAtRisk95,
      valueAtRisk99,
      conditionalValueAtRisk,
      maxConsecutiveLosses: consecutiveStats.maxLosses,
      maxConsecutiveWins: consecutiveStats.maxWins,
      downDeviationAnnualized,
      sortinoRatio,
      sterlingRatio
    };
  }

  private calculateEquityCurve(trades: Trade[], initialCapital: number): EquityCurvePoint[] {
    const curve: EquityCurvePoint[] = [];
    let currentEquity = initialCapital;
    let peakEquity = initialCapital;
    let tradeCount = 0;

    // Add starting point
    const startDate = trades.length > 0 ? trades[0].entryTime : new Date();
    curve.push({
      timestamp: startDate,
      equity: currentEquity,
      drawdown: 0,
      cumulativeReturn: 0,
      trades: 0
    });

    trades.forEach(trade => {
      if (trade.pnl !== undefined) {
        currentEquity += trade.pnl;
        tradeCount++;

        if (currentEquity > peakEquity) {
          peakEquity = currentEquity;
        }

        const drawdown = ((peakEquity - currentEquity) / peakEquity) * 100;
        const cumulativeReturn = ((currentEquity - initialCapital) / initialCapital) * 100;

        curve.push({
          timestamp: trade.exitTime || trade.entryTime,
          equity: currentEquity,
          drawdown,
          cumulativeReturn,
          trades: tradeCount
        });
      }
    });

    return curve;
  }

  private calculateDrawdownMetrics(equityCurve: EquityCurvePoint[]): {
    maxDrawdown: number;
    maxDrawdownPercentage: number;
  } {
    let maxDrawdown = 0;
    let maxDrawdownPercentage = 0;

    equityCurve.forEach(point => {
      if (point.drawdown > maxDrawdownPercentage) {
        maxDrawdownPercentage = point.drawdown;
      }
    });

    // Calculate absolute max drawdown
    let peakEquity = 0;
    equityCurve.forEach(point => {
      if (point.equity > peakEquity) {
        peakEquity = point.equity;
      }
      const currentDrawdown = peakEquity - point.equity;
      if (currentDrawdown > maxDrawdown) {
        maxDrawdown = currentDrawdown;
      }
    });

    return { maxDrawdown, maxDrawdownPercentage };
  }

  private calculateDailyReturns(equityCurve: EquityCurvePoint[]): number[] {
    const returns: number[] = [];

    for (let i = 1; i < equityCurve.length; i++) {
      const prevEquity = equityCurve[i - 1].equity;
      const currentEquity = equityCurve[i].equity;
      const dailyReturn = ((currentEquity - prevEquity) / prevEquity) * 100;
      returns.push(dailyReturn);
    }

    return returns;
  }

  private calculateSharpeRatio(returns: number[]): number {
    if (returns.length === 0) return 0;

    const mean = returns.reduce((sum, ret) => sum + ret, 0) / returns.length;
    const variance = returns.reduce((sum, ret) => sum + Math.pow(ret - mean, 2), 0) / returns.length;
    const standardDeviation = Math.sqrt(variance);

    // Assuming risk-free rate of 5% annually, convert to daily
    const riskFreeRate = 0.05 / 252;
    const excessReturn = (mean / 100) - riskFreeRate;

    return standardDeviation > 0 ? (excessReturn / (standardDeviation / 100)) * Math.sqrt(252) : 0;
  }

  private annualizeReturn(totalReturnPercentage: number, startDate: Date, endDate: Date): number {
    const days = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
    const years = days / 365;
    return years > 0 ? totalReturnPercentage / years : 0;
  }

  private calculateTradingDays(startDate: Date, endDate: Date): number {
    const days = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
    // Approximate trading days (excluding weekends)
    return Math.floor(days * (5 / 7));
  }

  private analyzeTimeOfDayPerformance(trades: Trade[]): TimeOfDayPerformance[] {
    const hourlyStats: Map<number, { trades: number; totalPnL: number; wins: number }> = new Map();

    // Initialize all trading hours
    for (let hour = 9; hour <= 15; hour++) {
      hourlyStats.set(hour, { trades: 0, totalPnL: 0, wins: 0 });
    }

    trades.forEach(trade => {
      const hour = trade.entryTime.getHours();
      const stats = hourlyStats.get(hour);
      if (stats) {
        stats.trades++;
        stats.totalPnL += trade.pnl || 0;
        if ((trade.pnl || 0) > 0) {
          stats.wins++;
        }
      }
    });

    return Array.from(hourlyStats.entries()).map(([hour, stats]) => ({
      hour,
      trades: stats.trades,
      winRate: stats.trades > 0 ? (stats.wins / stats.trades) * 100 : 0,
      avgReturn: stats.trades > 0 ? stats.totalPnL / stats.trades : 0,
      totalPnL: stats.totalPnL
    }));
  }

  private analyzeStrategyPerformance(trades: Trade[]): StrategyPerformance[] {
    const strategyStats: Map<string, {
      trades: number;
      wins: number;
      totalPnL: number;
      equityCurve: number[];
    }> = new Map();

    trades.forEach(trade => {
      if (!strategyStats.has(trade.strategy)) {
        strategyStats.set(trade.strategy, {
          trades: 0,
          wins: 0,
          totalPnL: 0,
          equityCurve: []
        });
      }

      const stats = strategyStats.get(trade.strategy)!;
      stats.trades++;
      stats.totalPnL += trade.pnl || 0;
      stats.equityCurve.push(stats.totalPnL);
      if ((trade.pnl || 0) > 0) {
        stats.wins++;
      }
    });

    return Array.from(strategyStats.entries()).map(([strategy, stats]) => {
      const maxDrawdown = this.calculateMaxDrawdownFromReturns(stats.equityCurve);
      const returns = stats.equityCurve.map((val, i) =>
        i === 0 ? 0 : ((val - stats.equityCurve[i - 1]) / Math.abs(stats.equityCurve[i - 1] || 1)) * 100
      );
      const sharpeRatio = this.calculateSharpeRatio(returns);

      return {
        strategyName: strategy,
        trades: stats.trades,
        winRate: stats.trades > 0 ? (stats.wins / stats.trades) * 100 : 0,
        totalPnL: stats.totalPnL,
        avgReturn: stats.trades > 0 ? stats.totalPnL / stats.trades : 0,
        maxDrawdown,
        sharpeRatio
      };
    });
  }

  private calculateMonthlyReturns(trades: Trade[]): MonthlyReturn[] {
    const monthlyStats: Map<string, {
      totalPnL: number;
      trades: number;
      wins: number;
    }> = new Map();

    trades.forEach(trade => {
      const date = trade.exitTime || trade.entryTime;
      const monthKey = `${date.getFullYear()}-${date.getMonth() + 1}`;

      if (!monthlyStats.has(monthKey)) {
        monthlyStats.set(monthKey, { totalPnL: 0, trades: 0, wins: 0 });
      }

      const stats = monthlyStats.get(monthKey)!;
      stats.totalPnL += trade.pnl || 0;
      stats.trades++;
      if ((trade.pnl || 0) > 0) {
        stats.wins++;
      }
    });

    return Array.from(monthlyStats.entries()).map(([monthKey, stats]) => {
      const [year, month] = monthKey.split('-').map(Number);
      return {
        month: new Date(year, month - 1).toLocaleString('default', { month: 'long' }),
        year,
        return: stats.totalPnL,
        returnPercentage: 0, // Would need initial capital for the month
        trades: stats.trades,
        winRate: stats.trades > 0 ? (stats.wins / stats.trades) * 100 : 0
      };
    }).sort((a, b) => a.year - b.year ||
      new Date(Date.parse(a.month + " 1, 2000")).getMonth() - new Date(Date.parse(b.month + " 1, 2000")).getMonth());
  }

  private identifyDrawdownPeriods(equityCurve: EquityCurvePoint[]): DrawdownPeriod[] {
    const drawdownPeriods: DrawdownPeriod[] = [];
    let inDrawdown = false;
    let drawdownStart: Date | null = null;
    let maxDrawdownInPeriod = 0;
    let maxDrawdownPercentageInPeriod = 0;

    equityCurve.forEach((point, index) => {
      if (point.drawdown > 0 && !inDrawdown) {
        // Start of drawdown
        inDrawdown = true;
        drawdownStart = point.timestamp;
        maxDrawdownInPeriod = 0;
        maxDrawdownPercentageInPeriod = 0;
      }

      if (inDrawdown) {
        const absoluteDrawdown = index > 0 ?
          Math.max(...equityCurve.slice(0, index + 1).map(p => p.equity)) - point.equity : 0;

        if (absoluteDrawdown > maxDrawdownInPeriod) {
          maxDrawdownInPeriod = absoluteDrawdown;
        }
        if (point.drawdown > maxDrawdownPercentageInPeriod) {
          maxDrawdownPercentageInPeriod = point.drawdown;
        }
      }

      if (point.drawdown === 0 && inDrawdown) {
        // End of drawdown (recovery)
        inDrawdown = false;
        if (drawdownStart) {
          const duration = (point.timestamp.getTime() - (drawdownStart as Date).getTime()) / (1000 * 60 * 60 * 24);
          drawdownPeriods.push({
            startDate: drawdownStart as Date,
            endDate: point.timestamp,
            duration,
            maxDrawdown: maxDrawdownInPeriod,
            maxDrawdownPercentage: maxDrawdownPercentageInPeriod,
            recovery: true,
            recoveryDate: point.timestamp
          });
        }
      }
    });

    // Handle ongoing drawdown
    if (inDrawdown && drawdownStart && equityCurve.length > 0) {
      const lastPoint = equityCurve[equityCurve.length - 1];
      const duration = (lastPoint.timestamp.getTime() - (drawdownStart as Date).getTime()) / (1000 * 60 * 60 * 24);
      drawdownPeriods.push({
        startDate: drawdownStart as Date,
        endDate: lastPoint.timestamp,
        duration,
        maxDrawdown: maxDrawdownInPeriod,
        maxDrawdownPercentage: maxDrawdownPercentageInPeriod,
        recovery: false
      });
    }

    return drawdownPeriods;
  }

  private calculateConsecutiveStats(trades: Trade[]): { maxWins: number; maxLosses: number } {
    let currentWinStreak = 0;
    let currentLossStreak = 0;
    let maxWinStreak = 0;
    let maxLossStreak = 0;

    trades.forEach(trade => {
      if ((trade.pnl || 0) > 0) {
        currentWinStreak++;
        currentLossStreak = 0;
        maxWinStreak = Math.max(maxWinStreak, currentWinStreak);
      } else {
        currentLossStreak++;
        currentWinStreak = 0;
        maxLossStreak = Math.max(maxLossStreak, currentLossStreak);
      }
    });

    return { maxWins: maxWinStreak, maxLosses: maxLossStreak };
  }

  private calculateAverageDrawdown(equityCurve: EquityCurvePoint[]): number {
    const drawdowns = equityCurve.map(point => point.drawdown).filter(dd => dd > 0);
    return drawdowns.length > 0 ? drawdowns.reduce((sum, dd) => sum + dd, 0) / drawdowns.length : 0;
  }

  private calculateMaxDrawdownFromReturns(equityCurve: number[]): number {
    let peak = equityCurve[0] || 0;
    let maxDD = 0;

    equityCurve.forEach(value => {
      if (value > peak) peak = value;
      const drawdown = peak - value;
      if (drawdown > maxDD) maxDD = drawdown;
    });

    return maxDD;
  }

  private getEmptyMetrics(): PerformanceMetrics {
    return {
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      winRate: 0,
      avgRiskRewardRatio: 0,
      expectancy: 0,
      totalReturn: 0,
      totalReturnPercentage: 0,
      maxDrawdown: 0,
      maxDrawdownPercentage: 0,
      sharpeRatio: 0,
      calmarRatio: 0,
      profitFactor: 0,
      averageHoldingPeriod: 0,
      tradingDays: 0,
      tradesPerDay: 0,
      timeOfDayAnalysis: [],
      strategyBreakdown: [],
      monthlyReturns: [],
      drawdownPeriods: []
    };
  }

  private getEmptyRiskMetrics(): RiskMetrics {
    return {
      valueAtRisk95: 0,
      valueAtRisk99: 0,
      conditionalValueAtRisk: 0,
      maxConsecutiveLosses: 0,
      maxConsecutiveWins: 0,
      downDeviationAnnualized: 0,
      sortinoRatio: 0,
      sterlingRatio: 0
    };
  }
}