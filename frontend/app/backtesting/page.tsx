'use client';

import { useState, useEffect } from 'react';
import BacktestDashboard from '@/components/backtesting/backtest-dashboard-simple';
import { Navbar } from '@/components/navigation/navbar';
import { useWebSocket } from '@/hooks/useWebSocket';
import { BacktestConfig } from '@/types/backtest.types';

export default function BacktestingPage() {
  const { isConnected } = useWebSocket();
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const handleRunBacktest = async (config: BacktestConfig) => {
    try {
      const response = await fetch('http://localhost:8000/api/backtest/run', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(config),
      });

      if (!response.ok) {
        throw new Error('Failed to start backtest');
      }

      const result = await response.json();
      console.log('Backtest started:', result);
    } catch (error) {
      console.error('Error starting backtest:', error);
      alert('Failed to start backtest. Please try again.');
    }
  };

  const handleStopBacktest = async () => {
    try {
      const response = await fetch('http://localhost:8000/api/backtest/stop', {
        method: 'POST',
      });

      if (!response.ok) {
        throw new Error('Failed to stop backtest');
      }

      console.log('Backtest stopped');
    } catch (error) {
      console.error('Error stopping backtest:', error);
      alert('Failed to stop backtest.');
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar
        isConnected={isConnected}
        currentTime={currentTime.toLocaleTimeString()}
      />
      <BacktestDashboard
        onRunBacktest={handleRunBacktest}
        onStopBacktest={handleStopBacktest}
      />
    </div>
  );
}