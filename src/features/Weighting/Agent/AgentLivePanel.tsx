'use client';

import { ArrowDownToLine, ArrowUpFromLine, CircleFill } from '@gravity-ui/icons';
import { Button, Chip } from '@heroui/react';

import { cn } from '@/lib/utils';

import type { AgentConnection, AgentSnapshot } from './useAgentWeight';

interface AgentLivePanelProps {
  snapshot: AgentSnapshot | null;
  connection: AgentConnection;
  pending: boolean;
  onSimulate: (weightKg: number | null) => void;
}

export function formatTonnes(weightKg: number): string {
  return (weightKg / 1000).toLocaleString('ru-RU', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
}

export function AgentLivePanel({
  snapshot,
  connection,
  pending,
  onSimulate,
}: AgentLivePanelProps) {
  const isOnline = connection === 'online' && snapshot?.connected === true;
  const statusColor = isOnline ? 'success' : connection === 'connecting' ? 'warning' : 'danger';

  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-2xl border shadow-sm',
        isOnline ? 'border-success/25' : 'border-separator/60',
      )}
    >
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-0',
          isOnline
            ? 'bg-gradient-to-br from-success/10 via-surface to-surface'
            : 'bg-gradient-to-br from-default/60 via-surface to-surface',
        )}
      />
      <div className="relative grid gap-4 p-4 md:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.8fr)] md:p-5">
        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted text-[11px] font-medium tracking-[0.14em] uppercase">
              Живой вес со станции
            </span>
            <Chip color={statusColor} size="sm" variant="soft">
              <CircleFill width={6} />
              <Chip.Label>
                {connection === 'online'
                  ? 'агент онлайн'
                  : connection === 'connecting'
                    ? 'подключение…'
                    : 'агент офлайн'}
              </Chip.Label>
            </Chip>
          </div>

          <div className="mt-1 flex min-w-0 flex-wrap items-end gap-x-3 gap-y-1">
            <span
              className={cn(
                'font-mono text-5xl leading-none font-semibold tracking-tight tabular-nums md:text-6xl',
                !snapshot && 'text-muted/40',
              )}
            >
              {snapshot ? formatTonnes(snapshot.weightKg) : '—'}
            </span>
            <span className="text-muted pb-1 text-lg font-medium">т</span>
            {snapshot ? (
              <Chip
                className="mb-1"
                color={snapshot.stable ? 'success' : 'warning'}
                size="sm"
                variant="secondary"
              >
                {snapshot.stable ? 'вес стабилен' : 'вес нестабилен'}
              </Chip>
            ) : null}
          </div>

          <p className="text-muted mt-2 text-xs">
            {snapshot
              ? `${snapshot.terminal} · платформа ${snapshot.platform} · обновлено ${new Date(
                snapshot.measuredAt,
              ).toLocaleTimeString('ru-RU')}`
              : 'Ожидание данных от терминала весов'}
          </p>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              { label: 'Терминал', value: snapshot?.terminal ?? '—' },
              { label: 'Платформа', value: snapshot ? String(snapshot.platform) : '—' },
              {
                label: 'Стабильность',
                value: snapshot ? (snapshot.stable ? 'да' : 'нет') : '—',
              },
            ].map((item) => (
              <div key={item.label} className="bg-surface/70 rounded-lg border border-separator/50 px-2.5 py-2">
                <p className="text-muted text-[10px]">{item.label}</p>
                <p className="mt-0.5 truncate text-xs font-medium">{item.value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex min-w-0 flex-col justify-between gap-3">
          <div className="bg-surface/70 rounded-xl border border-separator/50 p-3">
            <p className="text-muted text-[11px] font-medium">Эмулятор поста</p>
            <p className="text-muted mt-0.5 text-[11px]">
              На реальном посту команды заменяют показания весов.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                isDisabled={pending || connection !== 'online'}
                size="sm"
                variant="secondary"
                onPress={() => onSimulate(42340)}
              >
                <ArrowDownToLine className="size-4" />
                Заехал · 42,340 т
              </Button>
              <Button
                isDisabled={pending || connection !== 'online'}
                size="sm"
                variant="tertiary"
                onPress={() => onSimulate(null)}
              >
                <ArrowUpFromLine className="size-4" />
                Съехал
              </Button>
            </div>
          </div>

          {connection === 'offline' ? (
            <p className="text-muted text-[11px] leading-snug">
              Агент не найден. Запустите
              <code className="bg-default mx-1 rounded px-1 py-0.5">
                dotnet run --project src/WeighingStationAgent
              </code>
              в репозитории <code className="bg-default rounded px-1 py-0.5">weighing_station_agent</code>.
            </p>
          ) : (
            <p className="text-muted text-[11px] leading-snug">
              Вес приходит по WebSocket с локального поста и не сохраняется в БД до взвешивания.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
