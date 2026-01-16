'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatCurrency, formatTime } from '@/lib/utils';
import { MarketData } from '@/types/trading';

interface MarketDataCardProps {
  marketData: MarketData | null;
}

export function MarketDataCard({ marketData }: MarketDataCardProps) {
  if (!marketData) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Market Data</CardTitle>
          <CardDescription>Real-time market information</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">Waiting for market data...</p>
        </CardContent>
      </Card>
    );
  }

  const priceChange = marketData.price - marketData.vwap;
  const priceChangePercent = (priceChange / marketData.vwap) * 100;
  const isPositive = priceChange >= 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          {marketData.symbol}
          <Badge variant={isPositive ? 'bullish' : 'bearish'}>
            {isPositive ? '+' : ''}{priceChangePercent.toFixed(2)}%
          </Badge>
        </CardTitle>
        <CardDescription>
          Last updated: {formatTime(new Date(marketData.timestamp))}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Current Price</p>
            <p className="text-2xl font-bold">{formatCurrency(marketData.price, 0)}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">Volume</p>
            <p className="text-xl font-semibold">{marketData.volume.toLocaleString()}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm font-medium text-muted-foreground">VWAP</p>
            <p className="text-lg">{formatCurrency(marketData.vwap, 0)}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">ATR</p>
            <p className="text-lg">{marketData.atr.toFixed(1)}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm font-medium text-muted-foreground">EMA 20</p>
            <p className="text-lg">{formatCurrency(marketData.ema20, 0)}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">EMA 50</p>
            <p className="text-lg">{formatCurrency(marketData.ema50, 0)}</p>
          </div>
        </div>

        <div>
          <p className="text-sm font-medium text-muted-foreground">Candle Range</p>
          <p className="text-lg">{marketData.candleRange.toFixed(1)}</p>
        </div>
      </CardContent>
    </Card>
  );
}