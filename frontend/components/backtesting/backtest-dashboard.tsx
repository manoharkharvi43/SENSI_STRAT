"use client";

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import { Play, Square, Download, TrendingUp, TrendingDown, AlertTriangle } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';
import { BacktestConfig, BacktestResult, PerformanceMetrics } from '@/types/backtest.types';

interface BacktestDashboardProps {
  onRunBacktest?: (config: BacktestConfig) => void;
  onStopBacktest?: () => void;
}

export default function BacktestDashboard({ onRunBacktest, onStopBacktest }: BacktestDashboardProps) {
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [config, setConfig] = useState<Partial<BacktestConfig>>({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
    endDate: new Date(),
    initialCapital: 100000,
    positionSize: 10000,
    maxConcurrentTrades: 3,
    enabledStrategies: ['VWAP Pullback Continuation'],
    minConfidence: 'B'
  });
  const [results, setResults] = useState<BacktestResult | null>(null);
  const [selectedTab, setSelectedTab] = useState('config');

  const availableStrategies = [
    'VWAP Pullback Continuation',
    'Breakout',
    'Trap Detection'
  ];

  const handleRunBacktest = () => {
    if (!config.startDate || !config.endDate || !config.initialCapital || !config.positionSize) {
      alert('Please fill in all required fields');
      return;
    }

    const fullConfig: BacktestConfig = {
      startDate: config.startDate,
      endDate: config.endDate,
      initialCapital: config.initialCapital,
      positionSize: config.positionSize,
      maxConcurrentTrades: config.maxConcurrentTrades || 3,
      enabledStrategies: config.enabledStrategies || [],
      minConfidence: config.minConfidence || 'C',
      slippageModel: {
        type: 'PERCENTAGE',
        value: 10
      },
      commissionModel: {
        brokerType: 'ZERODHA',
        perTradeFee: 20,
        percentageFee: 0.05,
        gst: 18,
        stt: 0.025,
        stampDuty: 0.003
      },
      riskManagement: {
        stopLossPercentage: 20,
        trailingStopLoss: false,
        maxDailyLoss: 5000,
        maxDrawdown: 15,
        timeBasedExit: {
          enabled: true,
          exitTime: "15:00",
          forceExit: true
        }
      },
      dataSource: {
        symbol: 'NIFTY',
        includeOptionChain: true,
        timeframe: '1m'
      }
    };

    setIsRunning(true);
    setProgress(0);
    onRunBacktest?.(fullConfig);

    // Simulate progress for demo
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setIsRunning(false);
          // Generate mock results for demo
          setResults(generateMockResults(fullConfig));
          return 100;
        }
        return prev + Math.random() * 10;
      });
    }, 500);
  };

  const handleStopBacktest = () => {
    setIsRunning(false);
    setProgress(0);
    onStopBacktest?.();
  };

  const generateMockResults = (config: BacktestConfig): BacktestResult => {
    // Generate realistic mock results for demonstration
    const totalTrades = 45 + Math.floor(Math.random() * 30);
    const winRate = 55 + Math.random() * 20;
    const winningTrades = Math.floor(totalTrades * (winRate / 100));
    const losingTrades = totalTrades - winningTrades;

    return {
      config,
      trades: [], // Would contain actual trade data
      equity: config.initialCapital + (config.initialCapital * (0.05 + Math.random() * 0.15)),
      startEquity: config.initialCapital,
      maxDrawdown: 8000 + Math.random() * 4000,
      completedAt: new Date(),
      metrics: {
        totalTrades,
        winningTrades,
        losingTrades,
        winRate,
        avgRiskRewardRatio: 1.2 + Math.random() * 0.8,
        expectancy: 150 + Math.random() * 200,
        totalReturn: (config.initialCapital * (0.05 + Math.random() * 0.15)),
        totalReturnPercentage: 5 + Math.random() * 15,
        maxDrawdown: 8000 + Math.random() * 4000,
        maxDrawdownPercentage: 8 + Math.random() * 7,
        sharpeRatio: 0.8 + Math.random() * 1.2,
        calmarRatio: 1.1 + Math.random() * 0.8,
        profitFactor: 1.2 + Math.random() * 0.6,
        averageHoldingPeriod: 45 + Math.random() * 60,
        tradingDays: 20,
        tradesPerDay: 2.25,
        timeOfDayAnalysis: generateTimeOfDayData(),
        strategyBreakdown: generateStrategyBreakdown(config.enabledStrategies),
        monthlyReturns: [],
        drawdownPeriods: []
      }
    };
  };

  const generateTimeOfDayData = () => {
    return [
      { hour: 9, trades: 8, winRate: 62.5, avgReturn: 245, totalPnL: 1960 },
      { hour: 10, trades: 12, winRate: 58.3, avgReturn: 180, totalPnL: 2160 },
      { hour: 11, trades: 10, winRate: 70, avgReturn: 320, totalPnL: 3200 },
      { hour: 12, trades: 6, winRate: 50, avgReturn: 120, totalPnL: 720 },
      { hour: 13, trades: 5, winRate: 60, avgReturn: 200, totalPnL: 1000 },
      { hour: 14, trades: 4, winRate: 75, avgReturn: 400, totalPnL: 1600 }
    ];
  };

  const generateStrategyBreakdown = (strategies: string[]) => {
    return strategies.map(strategy => ({
      strategyName: strategy,
      trades: 15 + Math.floor(Math.random() * 20),
      winRate: 50 + Math.random() * 30,
      totalPnL: 2000 + Math.random() * 8000,
      avgReturn: 100 + Math.random() * 300,
      maxDrawdown: 1000 + Math.random() * 2000,
      sharpeRatio: 0.6 + Math.random() * 1.4
    }));
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  };

  const formatDate = (date: Date | undefined) => {
    return date?.toLocaleDateString('en-IN') || '';
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Backtesting Engine</h1>
        <div className="flex gap-2">
          <Button
            onClick={selectedTab === 'config' ? () => setSelectedTab('results') : () => setSelectedTab('config')}
            variant="outline"
          >
            {selectedTab === 'config' ? 'View Results' : 'Back to Config'}
          </Button>
          <Button onClick={handleRunBacktest} disabled={isRunning}>
            <Play className="w-4 h-4 mr-2" />
            {isRunning ? 'Running...' : 'Run Backtest'}
          </Button>
          {isRunning && (
            <Button onClick={handleStopBacktest} variant="destructive">
              <Square className="w-4 h-4 mr-2" />
              Stop
            </Button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      {isRunning && (
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Backtesting in progress...</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <Progress value={progress} className="w-full" />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Configuration Tab */}
      {selectedTab === 'config' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Basic Configuration */}
          <Card>
            <CardHeader>
              <CardTitle>Basic Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="startDate">Start Date</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={config.startDate?.toISOString().split('T')[0] || ''}
                    onChange={(e) => setConfig(prev => ({ ...prev, startDate: new Date(e.target.value) }))}
                  />
                </div>
                <div>
                  <Label htmlFor="endDate">End Date</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={config.endDate?.toISOString().split('T')[0] || ''}
                    onChange={(e) => setConfig(prev => ({ ...prev, endDate: new Date(e.target.value) }))}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="initialCapital">Initial Capital</Label>
                <Input
                  id="initialCapital"
                  type="number"
                  value={config.initialCapital || ''}
                  onChange={(e) => setConfig(prev => ({ ...prev, initialCapital: parseInt(e.target.value) }))}
                  placeholder="100000"
                />
              </div>

              <div>
                <Label htmlFor="positionSize">Position Size per Trade</Label>
                <Input
                  id="positionSize"
                  type="number"
                  value={config.positionSize || ''}
                  onChange={(e) => setConfig(prev => ({ ...prev, positionSize: parseInt(e.target.value) }))}
                  placeholder="10000"
                />
              </div>

              <div>
                <Label htmlFor="maxTrades">Max Concurrent Trades</Label>
                <Input
                  id="maxTrades"
                  type="number"
                  value={config.maxConcurrentTrades || ''}
                  onChange={(e) => setConfig(prev => ({ ...prev, maxConcurrentTrades: parseInt(e.target.value) }))}
                  placeholder="3"
                />
              </div>

              <div>
                <Label htmlFor="minConfidence">Minimum Signal Confidence</Label>
                <Select
                  value={config.minConfidence}
                  onValueChange={(value: 'A' | 'B' | 'C') => setConfig(prev => ({ ...prev, minConfidence: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select confidence level" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="A">Grade A (80%+)</SelectItem>
                    <SelectItem value="B">Grade B (60-79%)</SelectItem>
                    <SelectItem value="C">Grade C (40-59%)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Strategy Selection */}
          <Card>
            <CardHeader>
              <CardTitle>Strategy Selection</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Enabled Strategies</Label>
                <div className="space-y-2 mt-2">
                  {availableStrategies.map(strategy => (
                    <div key={strategy} className="flex items-center space-x-2">
                      <Checkbox
                        id={strategy}
                        checked={config.enabledStrategies?.includes(strategy)}
                        onCheckedChange={(checked) => {
                          setConfig(prev => ({
                            ...prev,
                            enabledStrategies: checked
                              ? [...(prev.enabledStrategies || []), strategy]
                              : (prev.enabledStrategies || []).filter(s => s !== strategy)
                          }));
                        }}
                      />
                      <Label htmlFor={strategy} className="text-sm font-normal">
                        {strategy}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-medium">Strategy Descriptions</h4>
                <div className="text-sm text-gray-600 space-y-1">
                  <p><strong>VWAP Pullback:</strong> Trades pullbacks to VWAP in trending markets</p>
                  <p><strong>Breakout:</strong> Trades volume-confirmed breakouts with volatility expansion</p>
                  <p><strong>Trap Detection:</strong> Identifies and fades fake breakouts</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Results Tab */}
      {selectedTab === 'results' && results && (
        <div className="space-y-6">
          {/* Key Metrics Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Total Return</p>
                    <p className="text-2xl font-bold text-green-600">
                      {formatCurrency(results.metrics.totalReturn)}
                    </p>
                    <p className="text-sm text-gray-500">
                      {results.metrics.totalReturnPercentage.toFixed(2)}%
                    </p>
                  </div>
                  <TrendingUp className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Win Rate</p>
                    <p className="text-2xl font-bold">
                      {results.metrics.winRate.toFixed(1)}%
                    </p>
                    <p className="text-sm text-gray-500">
                      {results.metrics.winningTrades}/{results.metrics.totalTrades}
                    </p>
                  </div>
                  <TrendingUp className="h-8 w-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Max Drawdown</p>
                    <p className="text-2xl font-bold text-red-600">
                      {formatCurrency(results.metrics.maxDrawdown)}
                    </p>
                    <p className="text-sm text-gray-500">
                      {results.metrics.maxDrawdownPercentage.toFixed(2)}%
                    </p>
                  </div>
                  <TrendingDown className="h-8 w-8 text-red-600" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Sharpe Ratio</p>
                    <p className="text-2xl font-bold">
                      {results.metrics.sharpeRatio.toFixed(2)}
                    </p>
                    <p className="text-sm text-gray-500">
                      Risk-adjusted return
                    </p>
                  </div>
                  <AlertTriangle className="h-8 w-8 text-purple-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Time of Day Performance */}
            <Card>
              <CardHeader>
                <CardTitle>Performance by Hour</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={results.metrics.timeOfDayAnalysis}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="hour" />
                    <YAxis yAxisId="left" />
                    <YAxis yAxisId="right" orientation="right" />
                    <Tooltip />
                    <Legend />
                    <Bar yAxisId="left" dataKey="totalPnL" fill="#8884d8" name="Total P&L" />
                    <Line yAxisId="right" dataKey="winRate" stroke="#ff7300" name="Win Rate %" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Strategy Breakdown */}
            <Card>
              <CardHeader>
                <CardTitle>Strategy Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {results.metrics.strategyBreakdown.map(strategy => (
                    <div key={strategy.strategyName} className="border rounded p-4">
                      <div className="flex justify-between items-center mb-2">
                        <h4 className="font-medium">{strategy.strategyName}</h4>
                        <span className="text-sm text-gray-500">{strategy.trades} trades</span>
                      </div>
                      <div className="grid grid-cols-3 gap-4 text-sm">
                        <div>
                          <p className="text-gray-600">Win Rate</p>
                          <p className="font-medium">{strategy.winRate.toFixed(1)}%</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Total P&L</p>
                          <p className="font-medium">{formatCurrency(strategy.totalPnL)}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Sharpe</p>
                          <p className="font-medium">{strategy.sharpeRatio.toFixed(2)}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Detailed Metrics */}
          <Card>
            <CardHeader>
              <CardTitle>Detailed Performance Metrics</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="space-y-4">
                  <h4 className="font-semibold text-lg">Trade Statistics</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Total Trades:</span>
                      <span className="font-medium">{results.metrics.totalTrades}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Winning Trades:</span>
                      <span className="font-medium text-green-600">{results.metrics.winningTrades}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Losing Trades:</span>
                      <span className="font-medium text-red-600">{results.metrics.losingTrades}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Average R:R Ratio:</span>
                      <span className="font-medium">{results.metrics.avgRiskRewardRatio.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Expectancy:</span>
                      <span className="font-medium">{formatCurrency(results.metrics.expectancy)}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-semibold text-lg">Risk Metrics</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Profit Factor:</span>
                      <span className="font-medium">{results.metrics.profitFactor.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Calmar Ratio:</span>
                      <span className="font-medium">{results.metrics.calmarRatio.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Avg Holding Period:</span>
                      <span className="font-medium">{results.metrics.averageHoldingPeriod.toFixed(0)} min</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-semibold text-lg">Trading Activity</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Trading Days:</span>
                      <span className="font-medium">{results.metrics.tradingDays}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Trades per Day:</span>
                      <span className="font-medium">{results.metrics.tradesPerDay.toFixed(1)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Start Date:</span>
                      <span className="font-medium">{formatDate(results.config.startDate)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>End Date:</span>
                      <span className="font-medium">{formatDate(results.config.endDate)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Quick Templates */}
      {selectedTab === 'config' && (
        <Card>
          <CardHeader>
            <CardTitle>Quick Templates</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Button
                variant="outline"
                className="p-4 h-auto flex flex-col items-start"
                onClick={() => {
                  setConfig({
                    ...config,
                    startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
                    endDate: new Date(),
                    initialCapital: 100000,
                    positionSize: 10000,
                    enabledStrategies: ['VWAP Pullback Continuation']
                  });
                }}
              >
                <h4 className="font-medium">Quick Test</h4>
                <p className="text-sm text-gray-600 mt-1">1 week, single strategy</p>
              </Button>

              <Button
                variant="outline"
                className="p-4 h-auto flex flex-col items-start"
                onClick={() => {
                  setConfig({
                    ...config,
                    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
                    endDate: new Date(),
                    initialCapital: 200000,
                    positionSize: 15000,
                    enabledStrategies: ['VWAP Pullback Continuation', 'Breakout']
                  });
                }}
              >
                <h4 className="font-medium">Monthly Analysis</h4>
                <p className="text-sm text-gray-600 mt-1">30 days, multiple strategies</p>
              </Button>

              <Button
                variant="outline"
                className="p-4 h-auto flex flex-col items-start"
                onClick={() => {
                  setConfig({
                    ...config,
                    startDate: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
                    endDate: new Date(),
                    initialCapital: 150000,
                    positionSize: 12000,
                    enabledStrategies: availableStrategies
                  });
                }}
              >
                <h4 className="font-medium">All Strategies</h4>
                <p className="text-sm text-gray-600 mt-1">2 weeks, compare all</p>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}