"use client";

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Play, Square, TrendingUp, TrendingDown, AlertTriangle } from 'lucide-react';
import { BacktestConfig } from '@/types/backtest.types';

interface BacktestDashboardProps {
  onRunBacktest?: (config: BacktestConfig) => void;
  onStopBacktest?: () => void;
}

export default function BacktestDashboard({ onRunBacktest, onStopBacktest }: BacktestDashboardProps) {
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [selectedTab, setSelectedTab] = useState('config');
  const [config, setConfig] = useState({
    startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    initialCapital: 100000,
    positionSize: 10000,
    maxConcurrentTrades: 3,
    enabledStrategies: ['VWAP Pullback Continuation'],
    minConfidence: 'B' as 'A' | 'B' | 'C'
  });

  const [mockResults, setMockResults] = useState({
    totalReturn: 12500,
    totalReturnPercentage: 12.5,
    winRate: 68.5,
    winningTrades: 31,
    totalTrades: 45,
    maxDrawdown: 8500,
    maxDrawdownPercentage: 8.5,
    sharpeRatio: 1.42
  });

  const strategies = [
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
      startDate: new Date(config.startDate),
      endDate: new Date(config.endDate),
      initialCapital: config.initialCapital,
      positionSize: config.positionSize,
      maxConcurrentTrades: config.maxConcurrentTrades,
      enabledStrategies: config.enabledStrategies,
      minConfidence: config.minConfidence,
      slippageModel: { type: 'PERCENTAGE', value: 10 },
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
        timeBasedExit: { enabled: true, exitTime: "15:00", forceExit: true }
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

    // Simulate progress
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setIsRunning(false);
          setSelectedTab('results');
          return 100;
        }
        return prev + Math.random() * 15;
      });
    }, 1000);
  };

  const handleStopBacktest = () => {
    setIsRunning(false);
    setProgress(0);
    onStopBacktest?.();
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  };

  const toggleStrategy = (strategy: string) => {
    setConfig(prev => ({
      ...prev,
      enabledStrategies: prev.enabledStrategies.includes(strategy)
        ? prev.enabledStrategies.filter(s => s !== strategy)
        : [...prev.enabledStrategies, strategy]
    }));
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Backtesting Engine</h1>
        <div className="flex gap-2">
          <Button
            onClick={() => setSelectedTab(selectedTab === 'config' ? 'results' : 'config')}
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
                    value={config.startDate}
                    onChange={(e) => setConfig(prev => ({ ...prev, startDate: e.target.value }))}
                  />
                </div>
                <div>
                  <Label htmlFor="endDate">End Date</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={config.endDate}
                    onChange={(e) => setConfig(prev => ({ ...prev, endDate: e.target.value }))}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="initialCapital">Initial Capital</Label>
                <Input
                  id="initialCapital"
                  type="number"
                  value={config.initialCapital}
                  onChange={(e) => setConfig(prev => ({ ...prev, initialCapital: parseInt(e.target.value) }))}
                  placeholder="100000"
                />
              </div>

              <div>
                <Label htmlFor="positionSize">Position Size per Trade</Label>
                <Input
                  id="positionSize"
                  type="number"
                  value={config.positionSize}
                  onChange={(e) => setConfig(prev => ({ ...prev, positionSize: parseInt(e.target.value) }))}
                  placeholder="10000"
                />
              </div>

              <div>
                <Label htmlFor="maxTrades">Max Concurrent Trades</Label>
                <Input
                  id="maxTrades"
                  type="number"
                  value={config.maxConcurrentTrades}
                  onChange={(e) => setConfig(prev => ({ ...prev, maxConcurrentTrades: parseInt(e.target.value) }))}
                  placeholder="3"
                />
              </div>

              <div>
                <Label htmlFor="minConfidence">Minimum Signal Confidence</Label>
                <div className="flex gap-2 mt-2">
                  {(['A', 'B', 'C'] as const).map(grade => (
                    <Button
                      key={grade}
                      variant={config.minConfidence === grade ? "default" : "outline"}
                      onClick={() => setConfig(prev => ({ ...prev, minConfidence: grade }))}
                    >
                      Grade {grade}
                    </Button>
                  ))}
                </div>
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
                  {strategies.map(strategy => (
                    <div key={strategy} className="flex items-center space-x-2">
                      <Button
                        variant={config.enabledStrategies.includes(strategy) ? "default" : "outline"}
                        size="sm"
                        onClick={() => toggleStrategy(strategy)}
                      >
                        {config.enabledStrategies.includes(strategy) ? '✓' : '+'}
                      </Button>
                      <Label className="text-sm font-normal cursor-pointer" onClick={() => toggleStrategy(strategy)}>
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

          {/* Quick Templates */}
          <Card className="md:col-span-2">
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
                      startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                      endDate: new Date().toISOString().split('T')[0],
                      initialCapital: 100000,
                      positionSize: 10000,
                      maxConcurrentTrades: 3,
                      enabledStrategies: ['VWAP Pullback Continuation'],
                      minConfidence: 'B'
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
                      startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                      endDate: new Date().toISOString().split('T')[0],
                      initialCapital: 200000,
                      positionSize: 15000,
                      maxConcurrentTrades: 5,
                      enabledStrategies: ['VWAP Pullback Continuation', 'Breakout'],
                      minConfidence: 'B'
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
                      startDate: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                      endDate: new Date().toISOString().split('T')[0],
                      initialCapital: 150000,
                      positionSize: 12000,
                      maxConcurrentTrades: 4,
                      enabledStrategies: strategies,
                      minConfidence: 'B'
                    });
                  }}
                >
                  <h4 className="font-medium">All Strategies</h4>
                  <p className="text-sm text-gray-600 mt-1">2 weeks, compare all</p>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Results Tab */}
      {selectedTab === 'results' && (
        <div className="space-y-6">
          {/* Key Metrics Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Total Return</p>
                    <p className="text-2xl font-bold text-green-600">
                      {formatCurrency(mockResults.totalReturn)}
                    </p>
                    <p className="text-sm text-gray-500">
                      {mockResults.totalReturnPercentage.toFixed(2)}%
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
                      {mockResults.winRate.toFixed(1)}%
                    </p>
                    <p className="text-sm text-gray-500">
                      {mockResults.winningTrades}/{mockResults.totalTrades}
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
                      {formatCurrency(mockResults.maxDrawdown)}
                    </p>
                    <p className="text-sm text-gray-500">
                      {mockResults.maxDrawdownPercentage.toFixed(2)}%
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
                      {mockResults.sharpeRatio.toFixed(2)}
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

          {/* Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Backtest Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="space-y-4">
                  <h4 className="font-semibold text-lg">Trade Statistics</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Total Trades:</span>
                      <span className="font-medium">{mockResults.totalTrades}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Winning Trades:</span>
                      <span className="font-medium text-green-600">{mockResults.winningTrades}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Losing Trades:</span>
                      <span className="font-medium text-red-600">{mockResults.totalTrades - mockResults.winningTrades}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Win Rate:</span>
                      <span className="font-medium">{mockResults.winRate.toFixed(1)}%</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-semibold text-lg">Performance</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Total Return:</span>
                      <span className="font-medium text-green-600">{formatCurrency(mockResults.totalReturn)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Return %:</span>
                      <span className="font-medium">{mockResults.totalReturnPercentage.toFixed(2)}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Sharpe Ratio:</span>
                      <span className="font-medium">{mockResults.sharpeRatio.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-semibold text-lg">Risk Metrics</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Max Drawdown:</span>
                      <span className="font-medium text-red-600">{formatCurrency(mockResults.maxDrawdown)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Drawdown %:</span>
                      <span className="font-medium">{mockResults.maxDrawdownPercentage.toFixed(2)}%</span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Status */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                  ✓ Backtest Completed
                </Badge>
                <span className="text-sm text-gray-600">
                  Results generated using sample data for demonstration
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}