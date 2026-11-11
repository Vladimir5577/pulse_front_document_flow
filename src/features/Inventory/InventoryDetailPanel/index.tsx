'use client';

import type { Key } from '@heroui/react';
import { Spinner, Tabs } from '@heroui/react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';

import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { cn, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetInventoryDetail } from '@/redux/inventory/inventorySlice';
import {
  assignInventoryItem,
  changeInventoryItemNomenclature,
  changeInventoryItemStatus,
  changeInventoryItemUpd,
  deleteInventoryItem,
  fetchInventoryHistory,
  fetchInventoryItem,
  moveInventoryItem,
  unassignInventoryItem,
} from '@/redux/inventory/inventoryThunk';
import type { InventoryItem, InventoryItemStatus } from '@/types/features/inventory';

import { useCategoryPath } from '../hooks/useCategoryPath';
import { AssignmentTab } from './AssignmentTab';
import { BackButton, DETAIL_TAB_CLASS } from './DetailShared';
import { HistoryTab } from './HistoryTab';
import { MainTab } from './MainTab';

type InventoryDetailPanelProps = {
  itemId: number;
  flushTop?: boolean;
  onBack?: () => void;
  detailPanelToggle?: ReactNode;
  onEdit: (item: InventoryItem) => void;
  onDeleted: () => void;
};

export function InventoryDetailPanel({
  itemId,
  flushTop = false,
  onBack,
  detailPanelToggle,
  onEdit,
  onDeleted,
}: InventoryDetailPanelProps) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const categoryPath = useCategoryPath();
  // Бэкенд пускает только ROLE_ADMIN: даже ROLE_INVENTORY_ADMIN получит 403.
  const canDelete = userRoles.includes('ROLE_ADMIN');
  const { items, detail, detailLoading, detailError, history, historyLoading, historyItemId,
    actionLoading } = useAppSelector((state) => state.inventory);

  // Вкладка управляемая: по ней решается, когда грузить историю. Между позициями
  // не сбрасывается — если человек листает ленты подряд, возвращать его на «Основное»
  // после каждой позиции было бы издевательством.
  const [selectedTab, setSelectedTab] = useState<Key>('main');
  const [isDeleting, setIsDeleting] = useState(false);

  /**
   * Позицию берём из списка: бэкенд собирает строку списка и карточку одним и тем же
   * `format()`, то есть данные уже здесь. `detail` — не копия на каждый клик, а запасной
   * ящик ровно для одного случая: заход по прямой ссылке `?item=…`, когда нужной строки
   * на загруженной странице нет.
   */
  const item = items.find((row) => row.id === itemId)
    ?? (detail?.id === itemId ? detail : null);

  useEffect(() => {
    // Три условия — три терминальных состояния, и каждое останавливает повтор:
    // нашли в списке или дозагрузили (item), запрос в пути (detailLoading), запрос
    // упал (detailError). Смена позиции сбрасывает ошибку и открывает путь заново.
    if (item || detailLoading || detailError) return;
    void dispatch(fetchInventoryItem(itemId));
  }, [detailError, detailLoading, dispatch, item, itemId]);

  // История грузится по открытию своей вкладки, а не вместе с карточкой: панель
  // открывается на «Основном», и до ленты человек может не дойти вовсе.
  useEffect(() => {
    if (selectedTab !== 'history' || historyItemId === itemId) return;
    void dispatch(fetchInventoryHistory(itemId));
  }, [dispatch, historyItemId, itemId, selectedTab]);

  // Смена позиции и уход с панели чистят ленту, сотрудников и запасной ящик —
  // чтобы от предыдущей позиции ничего не мелькнуло.
  useEffect(() => {
    dispatch(resetInventoryDetail());
  }, [dispatch, itemId]);

  useEffect(() => () => {
    dispatch(resetInventoryDetail());
  }, [dispatch]);

  // Обновляем ленту только если её уже открывали. Иначе каждая операция тянула бы
  // историю, которую человек не смотрел, — откроет, загрузится тогда же.
  const refreshHistory = useCallback(() => {
    if (historyItemId !== itemId) return;
    void dispatch(fetchInventoryHistory(itemId));
  }, [dispatch, historyItemId, itemId]);

  const runAction = useCallback(
    async (action: Promise<unknown>, successMessage: string) => {
      try {
        await action;
        toast.success(successMessage);
        refreshHistory();
      } catch {
        // apiFetch уже показал тост с причиной отказа
      }
    },
    [refreshHistory],
  );

  const handleStatusChange = useCallback(
    (status: InventoryItemStatus) => {
      if (!item || item.status === status) return;
      void runAction(dispatch(changeInventoryItemStatus(itemId, status)), 'Статус обновлён');
    },
    [item, dispatch, itemId, runAction],
  );

  const handleAssign = useCallback(
    async (userId: number) => {
      await dispatch(assignInventoryItem(itemId, userId));
      toast.success('Позиция закреплена');
      refreshHistory();
    },
    [dispatch, itemId, refreshHistory],
  );

  const handleUnassign = useCallback(() => {
    void runAction(dispatch(unassignInventoryItem(itemId)), 'Позиция снята с сотрудника');
  }, [dispatch, itemId, runAction]);

  const handleMove = useCallback(
    (organizationId: number) => {
      void runAction(dispatch(moveInventoryItem(itemId, organizationId)), 'Позиция перенесена');
    },
    [dispatch, itemId, runAction],
  );

  const handleNomenclatureChange = useCallback(
    (nomenclatureId: number) => {
      if (!item || item.nomenclature.id === nomenclatureId) return;
      void runAction(
        dispatch(changeInventoryItemNomenclature(itemId, nomenclatureId)),
        'Вид имущества изменён',
      );
    },
    [item, dispatch, itemId, runAction],
  );

  const handleUpdChange = useCallback(
    (updId: number | null) => {
      if (!item || (item.upd?.id ?? null) === updId) return;
      void runAction(
        dispatch(changeInventoryItemUpd(itemId, updId)),
        updId === null ? 'Документ отвязан' : 'Документ привязан',
      );
    },
    [item, dispatch, itemId, runAction],
  );

  const handleDelete = useCallback(async () => {
    if (!item) return;
    const number = item.inventoryNumber ?? 'б/н';
    const ok = await confirmDialog({
      title: 'Удалить позицию?',
      message: `«${item.nomenclature.name}» (${number}) и журнал движений исчезнут безвозвратно. `
        + 'Штатное выбытие — статус «Списан»: вещь остаётся в базе, по ней сходится инвентаризация. '
        + 'Удаление — только для ошибок ввода.',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) return;

    setIsDeleting(true);
    try {
      await dispatch(deleteInventoryItem(itemId));
      toast.success('Позиция удалена');
      onDeleted();
    } catch {
      // apiFetch уже показал тост: 403, если роль не ROLE_ADMIN
    } finally {
      setIsDeleting(false);
    }
  }, [confirmDialog, dispatch, item, itemId, onDeleted]);

  // Позиции нет — либо ждём дозагрузки по прямой ссылке, либо она не открылась.
  if (!item) {
    return detailError ? (
      <div className="flex flex-col items-start gap-3 px-4 py-6">
        {onBack ? <BackButton onBack={onBack} /> : null}
        <p className="text-danger text-sm" role="alert">
          {detailError}
        </p>
      </div>
    ) : (
      <div className="relative flex h-full items-center justify-center p-6">
        {onBack ? (
          <div className="absolute top-4 left-4">
            <BackButton onBack={onBack} />
          </div>
        ) : null}
        <Spinner className="spinner-balanced" color="accent" size="lg" />
      </div>
    );
  }

  return (
    <Tabs
      className={cn(
        'documents-flow-detail-tabs flex min-h-0 w-full flex-1 flex-col',
        flushTop && 'documents-flow-detail-tabs--flush',
      )}
      selectedKey={selectedTab}
      onSelectionChange={setSelectedTab}
    >
      <div className="sticky top-0 z-10 min-w-0 shrink-0 px-4 pt-4">
        <div className="flex items-start justify-between gap-2 pb-3">
          <div className="flex min-w-0 flex-1 items-start gap-1">
            {onBack ? <BackButton onBack={onBack} /> : null}
            {detailPanelToggle ? (
              <div className="flex shrink-0 pt-0.5">{detailPanelToggle}</div>
            ) : null}
            <div className="ml-2.5 flex min-w-0 flex-1 flex-col gap-0.5">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <h1 className="text-foreground text-base leading-tight font-semibold break-words sm:text-lg">
                  {item.nomenclature.name}
                </h1>
              </div>
              <p className="text-muted text-xs leading-snug break-words sm:text-sm">
                {item.inventoryNumber ?? 'б/н'}
                {' · '}
                {categoryPath(item.category) ?? 'без категории'}
                {' · '}
                {item.organization?.name ?? 'без организации'}
                {' · '}
                {formatDateTimeHumanized(item.createdAt)}
              </p>
            </div>
          </div>
        </div>

        <Tabs.ListContainer className="min-w-0 px-0">
          <Tabs.List
            aria-label="Разделы позиции"
            className="w-full overflow-x-auto overflow-y-clip [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <Tabs.Tab id="main" className={DETAIL_TAB_CLASS}>
              Основное
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab id="assignment" className={DETAIL_TAB_CLASS}>
              Операции
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab id="history" className={DETAIL_TAB_CLASS}>
              История
              <Tabs.Indicator />
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>
      </div>

      <MainTab
        detail={item}
        actionLoading={actionLoading}
        isDeleting={isDeleting}
        onStatusChange={handleStatusChange}
        onEdit={() => onEdit(item)}
        onDelete={canDelete ? handleDelete : undefined}
      />
      <AssignmentTab
        detail={item}
        actionLoading={actionLoading}
        onAssign={handleAssign}
        onUnassign={handleUnassign}
        onMove={handleMove}
        onNomenclatureChange={handleNomenclatureChange}
        onUpdChange={handleUpdChange}
      />
      <HistoryTab history={history} historyLoading={historyLoading} />
    </Tabs>
  );
}
