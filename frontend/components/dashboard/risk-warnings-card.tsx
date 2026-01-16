"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatTime } from "@/lib/utils";
import { RiskWarning } from "@/types/trading";

interface RiskWarningsCardProps {
  warnings: RiskWarning[];
}

export function RiskWarningsCard({ warnings }: RiskWarningsCardProps) {
  const activeWarnings = warnings.filter((warning) => {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    return new Date(warning.timestamp) > fiveMinutesAgo;
  });

  const highSeverityWarnings = activeWarnings.filter(
    (w) => w.severity === "HIGH"
  );
  const mediumSeverityWarnings = activeWarnings.filter(
    (w) => w.severity === "MEDIUM"
  );

  const getWarningIcon = (type: string) => {
    switch (type) {
      case "HIGH_THETA":
        return "⏰";
      case "LOW_VOLUME":
        return "📉";
      case "TIME_DECAY":
        return "⌛";
      case "IV_CRUSH":
        return "💥";
      case "SMALL_CANDLE":
        return "📏";
      default:
        return "⚠️";
    }
  };

  const getSeverityVariant = (severity: string) => {
    switch (severity) {
      case "HIGH":
        return "destructive";
      case "MEDIUM":
        return "medium";
      case "LOW":
        return "low";
      default:
        return "outline";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          Risk Warnings
          {activeWarnings.length > 0 && (
            <Badge
              variant={
                highSeverityWarnings.length > 0 ? "destructive" : "medium"
              }
            >
              {activeWarnings.length} Active
            </Badge>
          )}
        </CardTitle>
        <CardDescription>Real-time risk monitoring and alerts</CardDescription>
      </CardHeader>

      <CardContent>
        {activeWarnings.length === 0 ? (
          <div className="text-center py-4">
            <p className="text-muted-foreground">No active risk warnings</p>
            <p className="text-sm text-muted-foreground mt-1">
              All risk parameters are within acceptable limits
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[500px]  overflow-scroll relative">
            {activeWarnings.map((warning, index) => (
              <div
                key={index}
                className={`p-3 rounded-lg border ${
                  warning.severity === "HIGH"
                    ? "bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-900"
                    : warning.severity === "MEDIUM"
                    ? "bg-yellow-50 border-yellow-200 dark:bg-yellow-950/20 dark:border-yellow-900"
                    : "bg-blue-50 border-blue-200 dark:bg-blue-950/20 dark:border-blue-900"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-2">
                    <span className="text-lg">
                      {getWarningIcon(warning.type)}
                    </span>
                    <div>
                      <div className="flex items-center space-x-2 mb-1">
                        <Badge
                          variant={getSeverityVariant(warning.severity)}
                          className="text-xs"
                        >
                          {warning.severity}
                        </Badge>
                        <span className="text-sm font-medium">
                          {warning.type.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p
                        className={`text-sm ${
                          warning.severity === "HIGH"
                            ? "text-red-800 dark:text-red-200"
                            : warning.severity === "MEDIUM"
                            ? "text-yellow-800 dark:text-yellow-200"
                            : "text-blue-800 dark:text-blue-200"
                        }`}
                      >
                        {warning.message}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-muted-foreground whitespace-nowrap ml-2">
                    {formatTime(new Date(warning.timestamp))}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
        {highSeverityWarnings.length > 0 && (
          <div className="mt-4 p-3 bg-destructive/10 border border-destructive/20 rounded-lg ">
            <p className="text-sm font-medium text-destructive">
              🚨 Trading Blocked
            </p>
            <p className="text-sm text-destructive/80 mt-1">
              High-severity warnings detected. Option buying is currently
              disabled.
            </p>
          </div>
        )}

        <div className="mt-4 pt-3 border-t">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <p className="text-lg font-bold text-destructive">
                {highSeverityWarnings.length}
              </p>
              <p className="text-xs text-muted-foreground">High Risk</p>
            </div>
            <div>
              <p className="text-lg font-bold text-yellow-600">
                {mediumSeverityWarnings.length}
              </p>
              <p className="text-xs text-muted-foreground">Medium Risk</p>
            </div>
            <div>
              <p className="text-lg font-bold text-muted-foreground">
                {activeWarnings.length}
              </p>
              <p className="text-xs text-muted-foreground">Total Active</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
