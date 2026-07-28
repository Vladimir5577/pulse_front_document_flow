'use client';

import { Button, Spinner } from '@heroui/react';
import { useCallback, useEffect, useState } from 'react';

import { INVENTORY_IMPORT_PATH, inventoryUrl } from '@/features/Inventory/inventoryApi';
import { apiFetch } from '@/lib/api';
import { useAppSelector } from '@/redux/hooks';
import { formatDateHumanized } from '@/lib/utils';
import type {
  InventoryImportBatch,
  InventoryImportBatchListResponse,
} from '@/types/features/inventory';

/** Сколько прошлых загрузок показываем: список нужен «дойти до вчерашней», а не листать архив. */
const RECENT_LIMIT = 10;

type ImportRecentBatchesProps = {
  onOpen: (batchId: number) => void;
  /** Меняется после каждой загрузки — сигнал перечитать список. */
  refreshKey?: number;
};

/**
 * Реестр прошлых загрузок.
 *
 * Нужен, чтобы отказ по дублю файла не был тупиком: сообщение зовёт «открыть прошлую
 * загрузку», и открыть её должно быть откуда. Живёт вне redux — это вспомогательный
 * список, а не состояние мастера.
 */
export function ImportRecentBatches({ onOpen, refreshKey = 0 }: ImportRecentBatchesProps) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [batches, setBatches] = useState<InventoryImportBatch[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);

    apiFetch<InventoryImportBatchListResponse>(
      inventoryUrl(
        INVENTORY_IMPORT_PATH,
        new URLSearchParams({ page: '1', page_size: String(RECENT_LIMIT) }),
      ),
      {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    )
      .then((response) => {
        if (!cancelled) {
          setBatches(Array.isArray(response.batches) ? response.batches : []);
        }
      })
      .catch(() => {
        // Ошибка уже показана тостом в apiFetch; список просто останется пустым —
        // это вспомогательный блок, ронять из-за него экран загрузки незачем.
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  useEffect(() => load(), [load, refreshKey]);

  if (loading && batches.length === 0) {
    return (
      <div className="flex justify-center py-6">
        <Spinner size="sm" color="accent" />
      </div>
    );
  }

  if (batches.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-foreground text-sm font-semibold">Прошлые загрузки</h3>
      <p className="text-muted text-xs">
        Если файл уже загружали, повторно его не примут — откройте прежнюю загрузку отсюда.
      </p>
      <ul className="flex flex-col divide-y divide-[var(--border)]">
        {batches.map((batch) => (
          <li key={batch.id} className="flex items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{batch.filename ?? `Загрузка №${batch.id}`}</p>
              <p className="text-muted text-xs">
                {batch.format?.label ?? '—'}
                {batch.target_warehouse ? ` · ${batch.target_warehouse.name}` : ''}
                {batch.created_at ? ` · ${formatDateHumanized(batch.created_at)}` : ''}
                {` · ${batch.status.label}`}
              </p>
            </div>
            <Button size="sm" variant="ghost" onPress={() => onOpen(batch.id)}>
              Открыть
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
