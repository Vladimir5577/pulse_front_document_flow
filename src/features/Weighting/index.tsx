'use client';

import {
  ArrowDownToLine,
  ChartColumn,
  ChevronRight,
  CircleCheck,
  CircleXmark,
  Clock,
  Database,
  Gear,
  Key,
  ListCheck,
  ScalesBalanced,
  Terminal,
} from '@gravity-ui/icons';
import { Button, Chip, Skeleton } from '@heroui/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import type { WeighingSession } from '@/types/features/weighing';

import { formatTonnes } from './Agent/AgentLivePanel';
import { WEIGHING_DICTIONARIES } from './Dictionaries/dictionarySchema';
import { WeightingPage } from './WeightingPage';
import { WeightingStat } from './WeightingStat';
import { fetchWeighingOverview, type WeighingOverviewSummary } from './overviewApi';

const QUICK_LINKS = [
  {
    href: '/weighing/operator',
    label: 'Пульт оператора',
    description: 'Живой вес и новое взвешивание',
    icon: Terminal,
  },
  {
    href: '/weighing/journal',
    label: 'Журнал рейсов',
    description: 'Поиск, карточка, документы',
    icon: ListCheck,
  },
  {
    href: '/weighing/passes',
    label: 'Пропуска',
    description: 'Активные пропуска поста',
    icon: Key,
  },
  {
    href: '/weighing/reports',
    label: 'Отчёты',
    description: 'Бланки и печать',
    icon: ChartColumn,
  },
] as const;

const SESSION_STATUS = {
  open: { label: 'Открыт', color: 'warning' as const, icon: Clock },
  closed: { label: 'Закрыт', color: 'success' as const, icon: CircleCheck },
  cancelled: { label: 'Отменён', color: 'danger' as const, icon: CircleXmark },
};

function sessionTime(session: WeighingSession): string {
  const value = session.secondMeasuredAt ?? session.firstMeasuredAt ?? session.createdAt;
  return new Date(value).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function RecentSessionRow({ session }: { session: WeighingSession }) {
  const status = SESSION_STATUS[session.status];
  const StatusIcon = status.icon;
  return (
    <div className="hover:bg-default/40 flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-default/60">
        <StatusIcon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-semibold">{session.transportNumber}</span>
          <Chip color={status.color} size="sm" variant="soft">
            {status.label}
          </Chip>
        </div>
        <p className="text-muted mt-0.5 truncate text-xs">
          {[session.driverName, session.cargoName, session.counterpartyName]
            .filter(Boolean)
            .join(' · ') || 'Реквизиты не заполнены'}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="font-mono text-sm font-semibold tabular-nums">
          {session.netWeightKg != null
            ? `${formatTonnes(session.netWeightKg)} т`
            : `${formatTonnes(session.firstWeightKg)} т`}
        </p>
        <p className="text-muted mt-0.5 text-[11px]">{sessionTime(session)}</p>
      </div>
    </div>
  );
}

export default function WeightingOverview() {
  const router = useRouter();
  const [summary, setSummary] = useState<WeighingOverviewSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchWeighingOverview()
      .then((data) => {
        if (!cancelled) setSummary(data);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(
            loadError instanceof Error ? loadError.message : 'Не удалось загрузить сводку',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <WeightingPage
      description="Оперативная сводка поста: открытые рейсы, пропуска и последние взвешивания. Все действия — в пульте и журнале."
      eyebrow="АСУ весовой · пилот"
      icon={<ScalesBalanced className="size-5" />}
      title="Весовая"
      actions={
        <>
          <Button size="sm" variant="secondary" onPress={() => router.push('/weighing/journal')}>
            <ListCheck className="size-4" />
            Журнал
          </Button>
          <Button size="sm" variant="primary" onPress={() => router.push('/weighing/operator')}>
            <Terminal className="size-4" />
            Открыть пульт
          </Button>
        </>
      }
    >
      {error ? (
        <div className="border-warning/30 bg-warning/10 text-warning flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2.5 text-sm">
          <span className="font-medium">Сводка недоступна.</span>
          <span className="text-muted">{error}</span>
          <Button
            className="ml-auto"
            size="sm"
            variant="secondary"
            onPress={() => window.location.reload()}
          >
            Обновить
          </Button>
        </div>
      ) : null}

      <section aria-label="Показатели смены" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {loading ? (
          [0, 1, 2, 3].map((key) => <Skeleton key={key} className="h-[92px] rounded-xl" />)
        ) : (
          <>
            <WeightingStat
              hint="Ожидают второго взвешивания"
              icon={<Clock className="size-4" />}
              label="Открытые рейсы"
              tone="warning"
              value={summary?.open ?? 0}
            />
            <WeightingStat
              hint="Закрыто с начала дня"
              icon={<CircleCheck className="size-4" />}
              label="Закрыто сегодня"
              tone="success"
              value={summary?.closedToday ?? 0}
            />
            <WeightingStat
              hint="Отменено с начала дня"
              icon={<CircleXmark className="size-4" />}
              label="Отменено сегодня"
              tone="danger"
              value={summary?.cancelledToday ?? 0}
            />
            <WeightingStat
              hint="Действуют на посту"
              icon={<Key className="size-4" />}
              label="Активные пропуска"
              tone="accent"
              value={summary?.activePasses ?? 0}
            />
          </>
        )}
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,0.9fr)]">
        <section className="border-separator/60 bg-surface overflow-hidden rounded-xl border">
          <div className="border-separator/50 flex items-center justify-between gap-2 border-b px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold">Последние рейсы</h2>
              <p className="text-muted mt-0.5 text-xs">
                Всего в журнале: {summary?.total.toLocaleString('ru-RU') ?? '—'}
              </p>
            </div>
            <Button size="sm" variant="ghost" onPress={() => router.push('/weighing/journal')}>
              Все рейсы
              <ChevronRight className="size-4" />
            </Button>
          </div>

          <div className="p-1.5">
            {loading ? (
              <div className="space-y-1 p-2">
                {[0, 1, 2, 3].map((key) => (
                  <Skeleton key={key} className="h-12 rounded-xl" />
                ))}
              </div>
            ) : summary?.recent.length ? (
              <div className="divide-separator/40 divide-y">
                {summary.recent.map((session) => (
                  <RecentSessionRow key={session.id} session={session} />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                <span className="bg-default/60 text-muted grid size-10 place-items-center rounded-xl">
                  <ListCheck className="size-5" />
                </span>
                <p className="text-sm font-medium">Рейсов пока нет</p>
                <p className="text-muted max-w-sm text-xs">
                  Начните с первого взвешивания в пульте — рейс появится здесь и в журнале.
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  onPress={() => router.push('/weighing/operator')}
                >
                  <Terminal className="size-4" />
                  Открыть пульт
                </Button>
              </div>
            )}
          </div>
        </section>

        <div className="flex flex-col gap-4">
          <section className="border-separator/60 bg-surface rounded-xl border">
            <div className="border-separator/50 border-b px-4 py-3">
              <h2 className="text-sm font-semibold">Быстрые действия</h2>
            </div>
            <div className="grid gap-1 p-1.5">
              {QUICK_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    className="group hover:bg-default/50 flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors"
                    href={item.href}
                  >
                    <span className="bg-accent/10 text-accent grid size-8 shrink-0 place-items-center rounded-lg">
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{item.label}</span>
                      <span className="text-muted block truncate text-[11px]">
                        {item.description}
                      </span>
                    </span>
                    <ChevronRight className="text-muted size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                );
              })}
            </div>
          </section>

          <section className="border-separator/60 bg-surface grid grid-cols-2 gap-2 rounded-xl border p-3">
            <div className="bg-default/40 rounded-lg p-2.5">
              <p className="text-muted text-[11px]">Справочники</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">
                {WEIGHING_DICTIONARIES.length}
              </p>
            </div>
            <div className="bg-default/40 rounded-lg p-2.5">
              <p className="text-muted text-[11px]">Отчёты</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">{summary?.reports ?? '—'}</p>
            </div>
            <div className="bg-default/40 rounded-lg p-2.5">
              <p className="text-muted text-[11px]">База</p>
              <p className="mt-1 text-lg font-semibold">PostgreSQL</p>
            </div>
            <div className="bg-default/40 rounded-lg p-2.5">
              <p className="text-muted text-[11px]">Режим</p>
              <p className="mt-1 flex items-center gap-1 text-lg font-semibold">
                <span aria-hidden className="bg-success size-2 rounded-full" />
                Пилот
              </p>
            </div>
          </section>
        </div>
      </div>

      <div className="border-separator/60 bg-surface flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border px-4 py-3 text-xs">
        <span className="text-muted inline-flex items-center gap-1.5">
          <Database className="size-3.5" />
          Данные — go_weighing_service
        </span>
        <span className="text-muted inline-flex items-center gap-1.5">
          <Gear className="size-3.5" />
          Настройки поста и оборудования — в разделе «Настройки»
        </span>
        <Link
          className="text-accent ml-auto inline-flex items-center gap-1 font-medium hover:underline"
          href="/weighing/reports"
        >
          <ArrowDownToLine className="size-3.5" />
          Скачать журнал
        </Link>
      </div>
    </WeightingPage>
  );
}
