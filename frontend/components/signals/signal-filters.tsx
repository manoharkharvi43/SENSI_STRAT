'use client';

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface SignalFiltersProps {
  availableSymbols: string[];
  selectedSymbol: string | null;
  onSymbolSelect: (symbol: string | null) => void;
  totalSignals: number;
  filteredSignals: number;
}

export function SignalFilters({
  availableSymbols,
  selectedSymbol,
  onSymbolSelect,
  totalSignals,
  filteredSignals
}: SignalFiltersProps) {
  return (
    <div className="flex flex-col space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Active Signals</h2>
        <div className="flex items-center space-x-2">
          {selectedSymbol && (
            <Badge variant="secondary">
              Filtered: {filteredSignals}
            </Badge>
          )}
          <Badge variant="outline">
            {selectedSymbol ? `${filteredSignals} of ${totalSignals}` : `${totalSignals} Active`}
          </Badge>
        </div>
      </div>

      {availableSymbols.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant={selectedSymbol === null ? "default" : "outline"}
            size="sm"
            onClick={() => onSymbolSelect(null)}
            className="text-xs"
          >
            All Symbols
          </Button>
          {availableSymbols.map((symbol) => (
            <Button
              key={symbol}
              variant={selectedSymbol === symbol ? "default" : "outline"}
              size="sm"
              onClick={() => onSymbolSelect(symbol)}
              className="text-xs"
            >
              {symbol}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}