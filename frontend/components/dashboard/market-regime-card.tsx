'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatTime } from '@/lib/utils';
import { MarketRegime } from '@/types/trading';

interface MarketRegimeCardProps {
  regime: MarketRegime | null;
}

export function MarketRegimeCard({ regime }: MarketRegimeCardProps) {
  if (!regime) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Market Regime</CardTitle>
          <CardDescription>Current market condition analysis</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">Analyzing market regime...</p>
        </CardContent>
      </Card>
    );
  }

  const getRegimeColor = (type: string) => {
    switch (type) {
      case 'TREND_MOMENTUM':
        return 'bullish';
      case 'BREAKOUT_VOLATILITY_EXPANSION':
        return 'high';
      case 'RANGE_LOW_VOLATILITY':
        return 'neutral';
      default:
        return 'outline';
    }
  };

  const getRegimeDisplayName = (type: string) => {
    switch (type) {
      case 'TREND_MOMENTUM':
        return 'Trend + Momentum';
      case 'BREAKOUT_VOLATILITY_EXPANSION':
        return 'Breakout + Vol Expansion';
      case 'RANGE_LOW_VOLATILITY':
        return 'Range / Low Volatility';
      default:
        return type;
    }
  };

  const confidencePercentage = Math.round(regime.confidence * 100);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          Market Regime
          <Badge variant={getRegimeColor(regime.type)}>
            {confidencePercentage}% Confidence
          </Badge>
        </CardTitle>
        <CardDescription>
          Updated: {formatTime(new Date(regime.timestamp))}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground mb-2">Current Regime</p>
          <div className="p-3 bg-muted rounded-lg">
            <p className="font-semibold text-lg">
              {getRegimeDisplayName(regime.type)}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <h4 className="text-sm font-medium">Key Indicators</h4>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">VWAP Slope:</span>
              <span className={regime.indicators.vwapSlope > 0 ? 'text-bullish' : 'text-bearish'}>
                {regime.indicators.vwapSlope.toFixed(2)}%
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-muted-foreground">EMA Slope:</span>
              <span className={regime.indicators.emaSlope > 0 ? 'text-bullish' : 'text-bearish'}>
                {regime.indicators.emaSlope.toFixed(2)}%
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-muted-foreground">ATR Trend:</span>
              <span className={regime.indicators.atrTrend > 0 ? 'text-bullish' : 'text-bearish'}>
                {regime.indicators.atrTrend.toFixed(1)}%
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-muted-foreground">VWAP Distance:</span>
              <span>{regime.indicators.distanceFromVwap.toFixed(2)}%</span>
            </div>

            <div className="flex justify-between col-span-2">
              <span className="text-muted-foreground">Volume Ratio:</span>
              <span className={regime.indicators.volumeRatio > 1 ? 'text-bullish' : 'text-bearish'}>
                {regime.indicators.volumeRatio.toFixed(2)}x
              </span>
            </div>
          </div>
        </div>

        <div className="pt-2 border-t">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Regime Strength</span>
            <div className="flex items-center space-x-2">
              <div className="w-16 h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    confidencePercentage >= 80 ? 'bg-bullish' :
                    confidencePercentage >= 60 ? 'bg-neutral' : 'bg-bearish'
                  }`}
                  style={{ width: `${confidencePercentage}%` }}
                />
              </div>
              <span className="text-sm font-medium">{confidencePercentage}%</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}