"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  formatCurrency,
  formatTime,
  getConfidenceColor,
  getDirectionColor,
} from "@/lib/utils";
import { TradingSignal } from "@/types/trading";

interface SignalCardProps {
  signal: TradingSignal;
}

export function SignalCard({ signal }: SignalCardProps) {
  const timeRemaining = Math.max(
    0,
    Math.floor(
      (new Date(signal.validUntil).getTime() - Date.now()) / (1000 * 60)
    )
  );

  const confidenceColor = getConfidenceColor(signal.confidence);
  const directionColor = getDirectionColor(signal.direction);

  return (
    <Card
      className={`${
        signal.direction === "CALL" ? "signal-bullish" : "signal-bearish"
      }`}
    >
      <CardHeader className="pb-3">
        <p>{signal?.symbol}</p>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">{signal.strategy}</CardTitle>
          <Badge
            variant={
              signal.confidence === "A"
                ? "high"
                : signal.confidence === "B"
                ? "medium"
                : "low"
            }
          >
            Grade {signal.confidence}
          </Badge>
        </div>
        <CardDescription>
          {signal.marketRegime.replace(/_/g, " ")}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="font-medium">Direction:</span>
          <Badge variant={signal.direction === "CALL" ? "bullish" : "bearish"}>
            {signal.direction}
          </Badge>
        </div>

        <div className="flex items-center justify-between">
          <span className="font-medium">Strike Type:</span>
          <span className="text-sm">
            {signal.strikeType.replace(/_/g, " ")}
          </span>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-medium">Entry Zone:</span>
            <span className="text-sm">
              {formatCurrency(signal.entryZone.min)} -{" "}
              {formatCurrency(signal.entryZone.max)}
            </span>
          </div>

          {signal.metadata.targetPrice && (
            <div className="flex items-center justify-between">
              <span className="font-medium">Target:</span>
              <span className="text-sm text-bullish">
                {formatCurrency(signal.metadata.targetPrice)}
              </span>
            </div>
          )}

          {signal.metadata.stopLoss && (
            <div className="flex items-center justify-between">
              <span className="font-medium">Stop Loss:</span>
              <span className="text-sm text-bearish">
                {formatCurrency(signal.metadata.stopLoss)}
              </span>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-medium">Risk Level:</span>
            <Badge
              variant={
                signal.riskLevel === "LOW"
                  ? "low"
                  : signal.riskLevel === "MEDIUM"
                  ? "medium"
                  : "high"
              }
            >
              {signal.riskLevel}
            </Badge>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-medium">Delta:</span>
            <span className="text-sm">
              {signal.metadata.deltaSuggestion.toFixed(2)}
            </span>
          </div>
        </div>

        {signal.metadata.thetaWarning && (
          <div className="rounded-md bg-yellow-50 p-2 border border-yellow-200 dark:bg-yellow-950/20 dark:border-yellow-900">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              ⚠️ High theta decay risk detected
            </p>
          </div>
        )}

        <div className="space-y-1">
          <span className="text-sm font-medium">Reasoning:</span>
          <ul className="text-xs space-y-1">
            {signal.reasoning.map((reason, index) => (
              <li key={index} className="text-muted-foreground">
                {reason}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center justify-between pt-2 border-t">
          <span className="text-xs text-muted-foreground">
            Generated: {formatTime(new Date(signal.timestamp))}
          </span>
          <span
            className={`text-xs ${
              timeRemaining < 5 ? "text-destructive" : "text-muted-foreground"
            }`}
          >
            Expires in {timeRemaining}m
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
