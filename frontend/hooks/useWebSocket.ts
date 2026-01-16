'use client';

import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useTradingStore } from '@/stores/trading-store';

export function useWebSocket() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  const {
    setMarketData,
    setMarketRegime,
    setOptionChain,
    addSignal,
    addRiskWarning,
    setActiveSignals
  } = useTradingStore();

  useEffect(() => {
    const socketInstance = io(process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000', {
      transports: ['websocket']
    });

    socketInstance.on('connect', () => {
      setIsConnected(true);
      console.log('Connected to trading backend');
    });

    socketInstance.on('disconnect', () => {
      setIsConnected(false);
      console.log('Disconnected from trading backend');
    });

    socketInstance.on('marketData', (data) => {
      setMarketData(data);
    });

    socketInstance.on('marketRegime', (regime) => {
      setMarketRegime(regime);
    });

    socketInstance.on('optionChain', (chainData) => {
      setOptionChain(new Map(chainData));
    });

    socketInstance.on('newSignal', (signal) => {
      addSignal(signal);
    });

    socketInstance.on('activeSignals', (signals) => {
      setActiveSignals(signals);
    });

    socketInstance.on('riskWarning', (warning) => {
      addRiskWarning(warning);
    });

    socketInstance.on('riskWarnings', (warnings) => {
      warnings.forEach((warning: any) => addRiskWarning(warning));
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
    };
  }, [setMarketData, setMarketRegime, setOptionChain, addSignal, addRiskWarning, setActiveSignals]);

  const subscribeToChannel = (channel: string) => {
    if (socket) {
      socket.emit('subscribe', channel);
    }
  };

  const unsubscribeFromChannel = (channel: string) => {
    if (socket) {
      socket.emit('unsubscribe', channel);
    }
  };

  const getActiveSignals = () => {
    if (socket) {
      socket.emit('getActiveSignals');
    }
  };

  const getCurrentRegime = () => {
    if (socket) {
      socket.emit('getCurrentRegime');
    }
  };

  return {
    socket,
    isConnected,
    subscribeToChannel,
    unsubscribeFromChannel,
    getActiveSignals,
    getCurrentRegime
  };
}