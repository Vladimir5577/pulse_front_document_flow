'use client';

import { ArrowDownToLine, ArrowUpFromLine, CircleFill } from '@gravity-ui/icons';
import { Button, Card, Chip } from '@heroui/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { toast } from '@/components/Toast';

interface AgentSnapshot {
  stationId: string;
  platform: number;
  terminal: string;
  weightKg: number;
  stable: boolean;
  connected: boolean;
  measuredAt: string;
  sequence: number;
}

type ConnectionState = 'connecting' | 'online' | 'offline';

const AGENT_WS =
  process.env.NEXT_PUBLIC_WEIGHING_AGENT_WS ?? 'ws://127.0.0.1:8095/ws/weight';

const DEMO_WEIGHT_KG = 42340;

function formatTonnes(weightKg: number): string {
  return (weightKg / 1000).toLocaleString('ru-RU', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
}

export function LiveWeightCard() {
  const [snapshot, setSnapshot] = useState<AgentSnapshot | null>(null);
  const [connection, setConnection] = useState<ConnectionState>('connecting');
  const [pending, setPending] = useState(false);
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

      socket.onerror = () => {
        socket.close();
      };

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

  const command = useCallback(async (path: string, body?: unknown) => {
    setPending(true);
    try {
      const response = await fetch(`/api/weighing-agent/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || 'Команда не выполнена');
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Не удалось отправить команду агенту',
      );
    } finally {
      setPending(false);
    }
  }, []);

  const isOnline = connection === 'online' && snapshot?.connected === true;

  return (
    <Card className="border border-separator">
      <Card.Header className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <Card.Title className="text-base">Живой вес со станции</Card.Title>
          <Card.Description className="text-xs">
            Station Agent по WebSocket. Значения приходят с локального поста, не из БД.
          </Card.Description>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Chip
            color={isOnline ? 'success' : connection === 'connecting' ? 'warning' : 'danger'}
            size="sm"
            variant="soft"
          >
            <CircleFill width={6} />
            <Chip.Label>
              {connection === 'online' ? 'агент онлайн' : connection === 'connecting' ? 'подключение…' : 'агент офлайн'}
            </Chip.Label>
          </Chip>
          {snapshot ? (
            <Chip color={snapshot.stable ? 'success' : 'warning'} size="sm" variant="secondary">
              {snapshot.stable ? 'вес стабилен' : 'вес нестабилен'}
            </Chip>
          ) : null}
        </div>
      </Card.Header>

      <Card.Content className="grid gap-4 sm:grid-cols-[1.1fr_1fr] sm:items-center">
        <div className="bg-default/40 rounded-xl border border-separator p-4">
          <p className="text-muted text-xs">Вес, т</p>
          <p className="font-mono text-4xl font-semibold tabular-nums">
            {snapshot ? formatTonnes(snapshot.weightKg) : '—'}
          </p>
          <p className="text-muted mt-1 text-xs">
            {snapshot
              ? `${snapshot.terminal} · платформа ${snapshot.platform} · обновлено ${new Date(snapshot.measuredAt).toLocaleTimeString('ru-RU')}`
              : 'Ожидание данных от терминала'}
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-muted text-xs">
            Демо-команды эмулятора. На реальном посту их заменят показания весов.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              isDisabled={pending || connection !== 'online'}
              variant="secondary"
              onPress={() => void command('api/simulate/truck', { weightKg: DEMO_WEIGHT_KG })}
            >
              <ArrowDownToLine className="size-4" />
              Заехал (42,340 т)
            </Button>
            <Button
              isDisabled={pending || connection !== 'online'}
              variant="tertiary"
              onPress={() => void command('api/simulate/clear')}
            >
              <ArrowUpFromLine className="size-4" />
              Съехал
            </Button>
          </div>
          {connection === 'offline' ? (
            <p className="text-muted text-xs">
              Агент не найден. Запустите его командой
              <code className="bg-default mx-1 rounded px-1 py-0.5">dotnet run --project src/WeighingStationAgent</code>
              в репозитории <code className="bg-default rounded px-1 py-0.5">weighing_station_agent</code>.
            </p>
          ) : null}
        </div>
      </Card.Content>
    </Card>
  );
}
