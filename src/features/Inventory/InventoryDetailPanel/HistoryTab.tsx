'use client';

import { ArrowRotateLeft } from '@gravity-ui/icons';
import { Skeleton, Tabs } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';

import { formatDateTimeHumanized } from '@/lib/utils';
import type { InventoryHistoryEntry } from '@/types/features/inventory';

import { formatHistoryDetails, formatUserFull } from '../utils';
import { DETAIL_PANEL_CLASS } from './DetailShared';

type HistoryTabProps = {
  history: InventoryHistoryEntry[];
  historyLoading: boolean;
};

export function HistoryTab({ history, historyLoading }: HistoryTabProps) {
  return (
    <Tabs.Panel id="history" className={DETAIL_PANEL_CLASS}>
      {historyLoading && history.length === 0 ? (
        <div className="space-y-2" aria-hidden>
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="space-y-1.5 py-2">
              <Skeleton className="h-4 w-40 rounded-sm" />
              <Skeleton className="h-3 w-64 max-w-full rounded-sm" />
            </div>
          ))}
        </div>
      ) : null}

      {!historyLoading && history.length === 0 ? (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <ArrowRotateLeft className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>История пуста</EmptyState.Title>
            <EmptyState.Description>
              Здесь появятся назначения, смены статуса и переносы позиции.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      ) : null}

      {history.length > 0 ? (
        <ol className="flex flex-col">
          {history.map((entry) => {
            const details = formatHistoryDetails(entry);
            return (
              <li
                key={entry.id}
                className="border-b border-default/20 py-2.5 text-sm last:border-b-0"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className="font-medium">{entry.actionLabel}</span>
                  <span className="text-muted text-xs whitespace-nowrap">
                    {formatDateTimeHumanized(entry.createdAt)}
                  </span>
                </div>
                {details ? (
                  <p className="text-muted mt-0.5 text-xs break-words">{details}</p>
                ) : null}
                {entry.changedBy ? (
                  <p className="text-muted mt-0.5 text-xs">{formatUserFull(entry.changedBy)}</p>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : null}
    </Tabs.Panel>
  );
}
