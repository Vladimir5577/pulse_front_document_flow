'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import type { WeighingMeasurement } from '@/types/features/weighing';

export interface AgentSnapshot {
  stationId: string;
  platform: number;
  terminal: string;
  weightKg: number;
  stable: boolean;
  connected: boolean;
  measuredAt: string;
  sequence: number;
}

export type AgentConnection = 'connecting' | 'online' | 'offline';

const AGENT_WS =
  process.env.NEXT_PUBLIC_WEIGHING_AGENT_WS ?? 'ws://127.0.0.1:8095/ws/weight';

export function useAgentWeight() {
  const [snapshot, setSnapshot] = useState<AgentSnapshot | null>(null);
  const [connection, setConnection] = useState<AgentConnection>('connecting');
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (cancelled) {
        return;
      }

      setConnection('connecting');
      const socket = new WebSocket(AGENT_WS);
      socketRef.current = socket;

      socket.onopen = () => {
        if (!cancelled) {
          setConnection('online');
        }
      };

      socket.onmessage = (event) => {
        try {
          setSnapshot(JSON.parse(String(event.data)) as AgentSnapshot);
        } catch {
          // некорректный кадр игнорируем
        }
      };

      socket.onerror = () => socket.close();

      socket.onclose = () => {
        if (cancelled) {
          return;
        }
        setConnection('offline');
        reconnectTimer = setTimeout(connect, 3000);
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
      }
      socketRef.current?.close();
    };
  }, []);

  const captureMeasurement = useCallback(async (): Promise<WeighingMeasurement> => {
    const response = await fetch('/api/weighing-agent/api/measurement', {
      method: 'GET',
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error('Не удалось получить измерение от агента');
    }

    return (await response.json()) as WeighingMeasurement;
  }, []);

  const simulate = useCallback(async (weightKg: number | null) => {
    const response = await fetch(
      weightKg === null
        ? '/api/weighing-agent/api/simulate/clear'
        : '/api/weighing-agent/api/simulate/truck',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: weightKg === null ? undefined : JSON.stringify({ weightKg }),
      },
    );

    if (!response.ok) {
      throw new Error('Команда эмулятору не выполнена');
    }
  }, []);

  const capturePhoto = useCallback(async () => {
    const response = await fetch('/api/weighing-agent/api/cameras/1/capture', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });

    if (!response.ok) {
      throw new Error('Не удалось получить снимок с камеры');
    }

    return (await response.json()) as {
      fileName: string;
      contentType: string;
      base64: string;
    };
  }, []);

  return {
    snapshot,
    connection,
    captureMeasurement,
    capturePhoto,
    simulate,
  };
}
