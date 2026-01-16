import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(value: number, decimals = 2): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

export function formatPercentage(value: number, decimals = 2): string {
  return `${value.toFixed(decimals)}%`
}

export function formatTime(date: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date)
}

export function getConfidenceColor(grade: 'A' | 'B' | 'C'): string {
  switch (grade) {
    case 'A':
      return 'text-high'
    case 'B':
      return 'text-medium'
    case 'C':
      return 'text-low'
    default:
      return 'text-muted-foreground'
  }
}

export function getDirectionColor(direction: 'CALL' | 'PUT' | 'NEUTRAL'): string {
  switch (direction) {
    case 'CALL':
      return 'text-bullish'
    case 'PUT':
      return 'text-bearish'
    case 'NEUTRAL':
      return 'text-neutral'
    default:
      return 'text-muted-foreground'
  }
}