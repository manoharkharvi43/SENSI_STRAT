"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SignalCard } from "@/components/signals/signal-card";
import { SignalFilters } from "@/components/signals/signal-filters";
import { MarketRegimeCard } from "@/components/dashboard/market-regime-card";
import { RiskWarningsCard } from "@/components/dashboard/risk-warnings-card";
import { MarketDataCard } from "@/components/dashboard/market-data-card";
import { Navbar } from "@/components/navigation/navbar";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useSampleData } from "@/hooks/useSampleData";
import { useTradingStore } from "@/stores/trading-store";

export default function Dashboard() {
  const { isConnected } = useWebSocket();
  const { marketData, marketRegime, activeSignals, riskWarnings } =
    useTradingStore();

  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);

  // Initialize sample data for testing
  useSampleData();

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Get unique symbols from active signals
  const availableSymbols = useMemo(() => {
    const symbols = new Set(activeSignals.map((signal) => signal.symbol));
    return Array.from(symbols).sort();
  }, [activeSignals]);

  // Filter signals by selected symbol
  const filteredSignals = useMemo(() => {
    if (!selectedSymbol) return activeSignals;
    return activeSignals.filter((signal) => signal.symbol === selectedSymbol);
  }, [activeSignals, selectedSymbol]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar
        isConnected={isConnected}
        currentTime={currentTime.toLocaleTimeString()}
      />

      <main className="container py-6">
        {/* Active Signals Section - Moved to Top */}
        <div className="mb-8">
          <SignalFilters
            availableSymbols={availableSymbols}
            selectedSymbol={selectedSymbol}
            onSymbolSelect={setSelectedSymbol}
            totalSignals={activeSignals.length}
            filteredSignals={filteredSignals.length}
          />

          <div className="mt-6">
            {filteredSignals.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center">
                  <p className="text-muted-foreground">
                    {activeSignals.length === 0
                      ? "No active signals at the moment"
                      : selectedSymbol
                      ? `No active signals for ${selectedSymbol}`
                      : "No signals match the current filter"}
                  </p>
                  <p className="text-sm text-muted-foreground mt-2">
                    {activeSignals.length === 0
                      ? "Signals will appear when market conditions align with strategies"
                      : selectedSymbol
                      ? `Try selecting a different symbol or 'All Symbols'. Available: ${availableSymbols.join(
                          ", "
                        )}`
                      : `Available symbols: ${availableSymbols.join(", ")}`}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredSignals
                  .sort((a, b) => {
                    // Sort by confidence (A > B > C), then by timestamp (newest first)
                    const confidenceOrder = { A: 3, B: 2, C: 1 };
                    const confidenceDiff =
                      confidenceOrder[b.confidence] -
                      confidenceOrder[a.confidence];
                    if (confidenceDiff !== 0) return confidenceDiff;
                    return (
                      new Date(b.timestamp).getTime() -
                      new Date(a.timestamp).getTime()
                    );
                  })
                  .map((signal) => (
                    <SignalCard key={signal.id} signal={signal} />
                  ))}
              </div>
            )}
          </div>
        </div>

        {/* Market Overview Section */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          <div className="md:col-span-1">
            <MarketDataCard marketData={marketData} />
          </div>

          <div className="md:col-span-1">
            <MarketRegimeCard regime={marketRegime} />
          </div>

          <div className="md:col-span-1">
            <RiskWarningsCard warnings={riskWarnings} />
          </div>
        </div>

        <div className="mt-8">
          <Card>
            <CardHeader>
              <CardTitle>Disclaimer</CardTitle>
              <CardDescription>Important Legal Notice</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                This trading assistant is for educational and informational
                purposes only. It does not provide personalized investment
                advice. All trading decisions are your own responsibility. Past
                performance does not guarantee future results. Options trading
                involves substantial risk and is not suitable for all investors.
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
