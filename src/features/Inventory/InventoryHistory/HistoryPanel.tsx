'use client';

import { Clock } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import {
  INVENTORY_HISTORY_PATH,
  inventoryErrorMessage,
  inventoryHistoryActionLabel,
  inventoryUrl,
} from '@/features/Inventory/inventoryApi';
import { apiFetch } from '@/lib/api';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import type { InventoryHistoryEntry, InventoryPagination } from '@/types/features/inventory';

export type InventoryHistoryPanelProps = {
  /** Одно из `INVENTORY_HISTORY_ENTITY` (`document`, `device`, `device_credential`). */
  entityType: string;
  entityId: number;
  title?: string;
};

/**
 * Одно значение payload журнала.
 *
 * Бэкенд вырезает секреты по имени ключа и подставляет строку '[REDACTED]'.
 * Её показываем приглушённо с пометкой «скрыто» — «раскрывать» нечего,
 * значение на сервере заменено до ответа.
 */
function PayloadValue({ value }: { value: unknown }) {
  if (value === '[REDACTED]') {
    return <span className="text-muted/70 italic">скрыто</span>;
  }

  if (value !== null && typeof value === 'object') {
    return <span className="break-all">{JSON.stringify(value)}</span>;
  }

  return <span className="break-all">{String(value)}</span>;
}

/** Раскрывающийся payload записи журнала: аккуратный список «ключ: значение». */
function PayloadDetails({ payload }: { payload: Record<string, unknown> }) {
  const entries = Object.entries(payload);
  if (entries.length === 0) {
    return null;
  }

  return (
    <details className="group">
      <summary className="text-accent cursor-pointer text-xs select-none">
        Подробности ({entries.length})
      </summary>
      <dl className="border-border mt-1 flex flex-col gap-1 rounded-lg border p-2">
        {entries.map(([key, value]) => (
          <div key={key} className="flex gap-2 text-xs">
            <dt className="text-muted shrink-0 font-medium">{key}:</dt>
            <dd className="text-foreground min-w-0">
              <PayloadValue value={value} />
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/**
 * Переиспользуемая панель журнала изменений сущности (документ, устройство, доступ).
 *
 * Сознательно БЕЗ redux: панель вставляется в карточки документа и устройства,
 * где глобальный стейт только мешал бы — данные нужны ровно на время показа панели.
 * Оба параметра (`entity_type`, `entity_id`) обязательны для API: без них бэкенд
 * отвечает 400 inventory_invalid_payload, поэтому пропы не опциональны.
 */
export function HistoryPanel({ entityType, entityId, title = 'Журнал изменений' }: InventoryHistoryPanelProps) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);

  const [entries, setEntries] = useState<InventoryHistoryEntry[]>([]);
  const [pagination, setPagination] = useState<InventoryPagination | null>(null);
  const [page, setPage] = useState(DEFAULT_PAGE);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Счётчик запросов: панель живёт во вкладке и в шите, которые закрывают и переоткрывают
   * на другой сущности. Без него медленный ответ по устройству A мог бы прилететь после
   * быстрого по устройству B и показать чужой журнал под правильной шапкой.
   * Тот же приём, что в NomenclaturePicker.
   */
  const requestIdRef = useRef(0);

  useEffect(() => {
    // Ответ, пришедший после размонтирования, не должен трогать стейт.
    return () => {
      requestIdRef.current += 1;
    };
  }, []);

  const load = useCallback(
    (nextPage: number) => {
      setLoading(true);
      setError(null);

      const requestId = (requestIdRef.current += 1);
      const query = new URLSearchParams({
        entity_type: entityType,
        entity_id: String(entityId),
        page: String(nextPage),
        page_size: String(DEFAULT_PAGE_SIZE),
      });

      // Ответ в конверте {history: [...], pagination} — разворачиваем явно:
      // apiFetch<T> приводит тип без проверки, забытый разворот даст пустой список.
      apiFetch<{ history?: InventoryHistoryEntry[]; pagination?: InventoryPagination }>(
        inventoryUrl(INVENTORY_HISTORY_PATH, query),
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      )
        .then((response) => {
          if (requestIdRef.current !== requestId) {
            return;
          }
          setEntries(Array.isArray(response.history) ? response.history : []);
          setPagination(response.pagination ?? null);
          setPage(nextPage);
        })
        .catch((e: unknown) => {
          if (requestIdRef.current !== requestId) {
            return;
          }
          // Тост уже показал apiFetch; здесь — inline-подпись, чтобы панель не выглядела зависшей.
          setError(inventoryErrorMessage(e, 'Не удалось загрузить журнал'));
        })
        .finally(() => {
          if (requestIdRef.current === requestId) {
            setLoading(false);
          }
        });
    },
    [accessToken, entityId, entityType],
  );

  // Грузим при монтировании и при смене сущности: записи другого entityId показывать нельзя.
  useEffect(() => {
    load(DEFAULT_PAGE);
  }, [load]);

  const totalPages = pagination?.total_pages ?? 1;
  const currentPage = pagination?.current_page ?? page;
  const totalItems = pagination?.total_items ?? 0;
  const itemsPerPage = pagination?.items_per_page ?? DEFAULT_PAGE_SIZE;

  const renderBody = () => {
    if (loading && entries.length === 0) {
      return (
        <div className="flex justify-center py-10">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    if (!loading && error) {
      return <p className="text-danger text-sm">{error}</p>;
    }

    if (!loading && entries.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <Clock className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Записей пока нет</EmptyState.Title>
            <EmptyState.Description>
              События появятся здесь после создания или изменения записи.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <ul className="border-border divide-border divide-y rounded-xl border">
        {entries.map((entry) => (
          <li key={entry.id} className="flex flex-col gap-1 px-3 py-2">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-foreground text-sm font-medium">
                {inventoryHistoryActionLabel(entry.action)}
              </span>
              <span className="text-muted text-xs">
                {formatDateTimeHumanized(entry.created_at)}
                {entry.user ? ` · ${entry.user.fullName}` : ''}
              </span>
            </div>
            {entry.payload ? <PayloadDetails payload={entry.payload} /> : null}
          </li>
        ))}
      </ul>
    );
  };

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-foreground text-sm font-semibold">{title}</h3>

      {renderBody()}

      {totalPages > 1 ? (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          itemsPerPage={itemsPerPage}
          isLoading={loading}
          onPageChange={load}
        />
      ) : null}
    </section>
  );
}

export default HistoryPanel;
