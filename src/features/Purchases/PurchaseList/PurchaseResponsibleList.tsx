'use client';

import { ArrowRotateRight } from '@gravity-ui/icons';
import { Button, Checkbox, Input, Spinner, Table, Tag, TagGroup, TextField } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Selection } from 'react-aria-components';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { toast } from '@/components/Toast';
import { AppAside } from '@/features/AppSidebar/AppAside';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import '@/features/DocumentsFlow/documentsFlowResizable.css';
import { cn, formatDate } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { purchaseFiltersChanged } from '@/redux/purchases/purchasesSlice';
import {
  fetchPurchaseDecisionRequired,
  fetchPurchaseDetail,
  fetchPurchaseList,
  purgePurchase,
} from '@/redux/purchases/purchasesThunk';
import type { PurchaseListItem } from '@/types/features/purchases';

import { PurchaseDetail } from '../PurchaseDetail';
import { PurchaseAdminNav } from '../components/PurchaseAdminNav';
import { PurchaseDecisionInboxButton } from '../components/PurchaseDecisionInboxButton';
import { PurchaseDetailPanelToggle } from '../components/PurchaseDetailPanelToggle';
import { InformationHint } from '../components/InformationHint';
import { PurchaseProgressCell } from '../components/PurchaseProgressCell';
import {
  ADMIN_DEFAULT_FILTER,
  ADMIN_FILTER_STORAGE_KEY,
  DIRECTOR_DEFAULT_FILTER,
  DIRECTOR_FILTER_STORAGE_KEY,
  PURCHASE_LIST_GROUPS,
} from '../constants';
import { usePurchaseAccess } from '../hooks/usePurchaseAccess';
import { useOpenDecisionFromUrl, usePurchaseDecisionInbox } from '../hooks/usePurchaseDecisionInbox';
import { PurchaseCreateChoiceModal } from '../modals/PurchaseCreateChoiceModal';
import { PurchaseDecisionModal } from '../modals/PurchaseDecisionModal';
import { formatPurchaseNumber, isDirectorPayHandoff } from '../utils/utils';

function parsePurchaseId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

function filterStorage(isAdmin: boolean) {
  return isAdmin
    ? { key: ADMIN_FILTER_STORAGE_KEY, fallback: ADMIN_DEFAULT_FILTER }
    : { key: DIRECTOR_FILTER_STORAGE_KEY, fallback: DIRECTOR_DEFAULT_FILTER };
}

/** Выбор переживает перезагрузку. Ошибки квоты/приватного режима молча глотаем. */
function persistListFilter(
  isAdmin: boolean,
  minAmount: number | null,
  overdue: boolean,
  progress: '' | 'new' | 'progress' | 'done',
) {
  try {
    localStorage.setItem(filterStorage(isAdmin).key, JSON.stringify({ minAmount, overdue, progress }));
  } catch {
    // localStorage недоступен — фильтр просто не переживёт перезагрузку
  }
}

/** Сохранённый фильтр или дефолт. Старый набор статусов больше не читаем: группа — это место на маршруте. */
function readListFilter(isAdmin: boolean): {
  statuses: string[];
  minAmount: number | null;
  overdue: boolean;
  progress: '' | 'new' | 'progress' | 'done';
} {
  const { key, fallback } = filterStorage(isAdmin);
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(key) ?? '');
    const saved = raw as { minAmount?: unknown; overdue?: unknown; progress?: unknown };
    const progress = saved.progress === 'new' || saved.progress === 'progress' || saved.progress === 'done'
      ? saved.progress
      : '';
    return {
      statuses: [],
      minAmount: typeof saved.minAmount === 'number' && saved.minAmount > 0 ? saved.minAmount : null,
      overdue: saved.overdue === true,
      progress,
    };
  } catch {
    return { ...fallback, statuses: [] };
  }
}

/**
 * Единственный список закупок. Состав строк решает бэк. «На оплату» — только
 * у директора, «Удалить» — только у админа. Справа карточка заявки; на узком
 * экране она занимает экран.
 */
export function PurchaseResponsibleList() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const confirmDialog = useConfirm();
  const { isAdmin, roles } = usePurchaseAccess();
  const isDirector = roles.some((role) => role.code === 'DIRECTOR');
  const { items, page, pageSize, total, filters, loading, error, actionLoading } =
    useAppSelector((state) => state.purchases);

  const selectedId = useMemo(
    () => parsePurchaseId(searchParams.get('purchase')),
    [searchParams],
  );
  const [isLg, setIsLg] = useState(false);
  const [isReady, setReady] = useState(false);
  const [searchDraft, setSearchDraft] = useState(filters.search);
  const [minAmountDraft, setMinAmountDraft] = useState(filters.minAmount !== null ? String(filters.minAmount) : '');
  const [inboxLane, setInboxLane] = useState<'decision' | 'pay'>('decision');
  const [createOpen, setCreateOpen] = useState(false);

  const inbox = usePurchaseDecisionInbox({
    initialDecisionId: searchParams.get('decision') === '1' ? selectedId : null,
    onDecided: (purchaseId) => {
      void dispatch(fetchPurchaseList({ page, filters }));
      if (selectedId === purchaseId) {
        void dispatch(fetchPurchaseDetail(purchaseId));
      }
    },
  });
  useOpenDecisionFromUrl(inbox.open, isReady && (isLg || selectedId == null) ? selectedId : null);

  const { queue } = inbox;
  const [payQueue, decisionQueue] = useMemo(() => {
    if (!isDirector) return [[], queue];
    const pay: typeof queue = [];
    const decision: typeof queue = [];
    for (const item of queue) {
      const handoff = 'pay' in item ? item.pay : isDirectorPayHandoff(item);
      (handoff ? pay : decision).push(item);
    }
    return [pay, decision];
  }, [queue, isDirector]);

  const focusedLane = inbox.focusId == null ? null
    : payQueue.some((item) => item.id === inbox.focusId) ? 'pay'
      : decisionQueue.some((item) => item.id === inbox.focusId) ? 'decision' : null;

  useEffect(() => {
    if (focusedLane) setInboxLane(focusedLane);
  }, [focusedLane]);

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsLg(query.matches);
    sync();
    setReady(true);
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  // Первая загрузка: фильтр из localStorage. Админ — все заявки, директор — очередь.
  useEffect(() => {
    const saved = readListFilter(isAdmin);
    setMinAmountDraft(saved.minAmount !== null ? String(saved.minAmount) : '');
    dispatch(purchaseFiltersChanged(saved));
    void dispatch(fetchPurchaseList({ page: 1, filters: saved }));
  }, [dispatch, isAdmin]);

  // Debounce поиска, как в обращениях (автоприменение).
  useEffect(() => {
    const handle = setTimeout(() => {
      if (searchDraft !== filters.search) {
        dispatch(purchaseFiltersChanged({ search: searchDraft }));
        void dispatch(fetchPurchaseList({ page: 1, filters: { search: searchDraft } }));
      }
    }, 400);
    return () => clearTimeout(handle);
  }, [dispatch, filters.search, searchDraft]);

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));

  const syncUrl = useCallback(
    (purchaseId: number | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (purchaseId) {
        params.set('purchase', String(purchaseId));
      } else {
        params.delete('purchase');
      }
      const query = params.toString();
      // pushState: без RSC-запроса, только query; «назад» и useSearchParams работают.
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  const handleRefresh = useCallback(() => {
    void dispatch(fetchPurchaseList({ page }));
    void dispatch(fetchPurchaseDecisionRequired()).catch(() => {});
    if (selectedId != null) {
      void dispatch(fetchPurchaseDetail(selectedId));
    }
  }, [dispatch, page, selectedId]);

  const handleSelect = useCallback(
    (purchaseId: number) => {
      syncUrl(purchaseId);
    },
    [syncUrl],
  );

  const handleCloseDetail = useCallback(() => {
    syncUrl(null);
  }, [syncUrl]);

  const selectedGroup = filters.progress || null;

  const handleStatusesFilter = useCallback(
    (keys: Selection) => {
      const id = keys === 'all' ? null : [...keys][0];
      const progress = id === 'new' || id === 'progress' || id === 'done' ? id : '';
      persistListFilter(isAdmin, filters.minAmount, filters.overdue, progress);
      dispatch(purchaseFiltersChanged({ progress, statuses: [] }));
      void dispatch(fetchPurchaseList({ page: 1, filters: { progress, statuses: [] } }));
    },
    [dispatch, filters.minAmount, filters.overdue, isAdmin],
  );

  const handleOverdueFilter = useCallback((overdue: boolean) => {
    persistListFilter(isAdmin, filters.minAmount, overdue, filters.progress);
    dispatch(purchaseFiltersChanged({ overdue }));
    void dispatch(fetchPurchaseList({ page: 1, filters: { overdue } }));
  }, [dispatch, filters.minAmount, filters.progress, isAdmin]);

  // Debounce порога цены — как у поиска (автоприменение)
  useEffect(() => {
    const handle = setTimeout(() => {
      const parsed = Number(minAmountDraft.replace(/\s/g, '').replace(',', '.'));
      const minAmount = minAmountDraft.trim() !== '' && Number.isFinite(parsed) && parsed > 0 ? parsed : null;
      if (minAmount !== filters.minAmount) {
        persistListFilter(isAdmin, minAmount, filters.overdue, filters.progress);
        dispatch(purchaseFiltersChanged({ minAmount }));
        void dispatch(fetchPurchaseList({ page: 1, filters: { minAmount } }));
      }
    }, 400);
    return () => clearTimeout(handle);
  }, [dispatch, filters.minAmount, filters.overdue, filters.progress, isAdmin, minAmountDraft]);

  const handlePurge = useCallback(async (item: PurchaseListItem) => {
    const ok = await confirmDialog({
      title: `Удалить заявку №${item.id} полностью?`,
      message: 'Заявка, маршрут и файлы будут удалены безвозвратно. Это не отмена — записи не останется.',
      confirmLabel: 'Удалить заявку',
      danger: true,
    });
    if (!ok) {
      return;
    }
    try {
      await dispatch(purgePurchase(item.id));
      syncUrl(null);
      void dispatch(fetchPurchaseList({ page, filters }));
      toast.success('Заявка удалена');
    } catch {
      // apiFetch показывает toast
    }
  }, [confirmDialog, dispatch, filters, page, syncUrl]);

  const tableBody = useMemo(() => {
    if (loading && items.length === 0) {
      return (
        <div className="flex min-h-48 flex-1 items-center justify-center">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    if (!loading && items.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Title>Заявок нет</EmptyState.Title>
            <EmptyState.Description>По текущим фильтрам заявки отсутствуют.</EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <Table
        variant="primary"
        className="lg:h-full lg:min-h-0 lg:[grid-template-rows:minmax(0,1fr)]"
      >
        <Table.ScrollContainer className="overflow-x-auto lg:max-h-full lg:overflow-y-auto">
          <Table.Content aria-label="Заявки на закупку — согласование" className="w-full min-w-fit">
            <Table.Header className="[&_th]:bg-surface-secondary [&_th]:sticky [&_th]:top-0 [&_th]:z-10">
              <Table.Column isRowHeader className="w-[40px]">№</Table.Column>
              <Table.Column className="min-w-0">Название</Table.Column>
              <Table.Column className="w-[130px]">Цена, ₽</Table.Column>
              <Table.Column className="w-[180px]">Прогресс</Table.Column>
              <Table.Column className="whitespace-nowrap">Желаемый срок поставки</Table.Column>
              {isAdmin ? <Table.Column className="w-[110px]" /> : null}
            </Table.Header>
            <Table.Body>
              {items.map((item, index) => {
                const isSelected = item.id === selectedId;
                return (
                  <Table.Row
                    key={item.id}
                    id={String(item.id)}
                    className={cn(
                      'group/row cursor-pointer',
                      isSelected && '[&_td]:!bg-accent/15 hover:[&_td]:!bg-accent/20',
                      index === items.length - 1 && '[&_td]:border-b-0',
                    )}
                    onAction={() => handleSelect(item.id)}
                  >
                    <Table.Cell className="text-muted font-mono text-xs">{item.id}</Table.Cell>
                    <Table.Cell className="max-w-0 min-w-0 font-medium">
                      <div className="flex min-w-0 items-center gap-1">
                        <span title={item.title} 
                          className="block min-w-0 max-w-[420px] truncate underline-offset-2 group-hover/row:underline">
                          {item.title}
                        </span>
                        {item.createdAs.value === 'FAST' ? null : (
                          <InformationHint
                            heading={item.createdBy?.name ?? '—'}
                            text={item.description?.trim() || 'Без описания'}
                          />
                        )}
                      </div>
                    </Table.Cell>
                    <Table.Cell className="text-sm tabular-nums">{formatPurchaseNumber(item.totalAmount)}</Table.Cell>
                    <Table.Cell><PurchaseProgressCell currentStage={item.currentStage} allExcluded={item.allExcluded} stages={item.stages} status={item.status} withCounter /></Table.Cell>
                    <Table.Cell className="whitespace-nowrap text-sm text-muted">
                      {item.dueDate ? formatDate(item.dueDate) : '—'}
                    </Table.Cell>
                    {isAdmin ? (
                      <Table.Cell>
                        <span
                          onClick={(event) => event.stopPropagation()}
                          onPointerDown={(event) => event.stopPropagation()}
                        >
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-danger"
                            isPending={actionLoading}
                            onPress={() => void handlePurge(item)}
                          >
                            Удалить
                          </Button>
                        </span>
                      </Table.Cell>
                    ) : null}
                  </Table.Row>
                );
              })}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
    );
  }, [actionLoading, handlePurge, handleSelect, isAdmin, items, loading, selectedId]);

  const reviewButton = inbox.queueError ? (
    <Button className="mb-3 shrink-0" variant="secondary" onPress={() => {
      void dispatch(fetchPurchaseDecisionRequired({ foreground: true })).catch(() => {});
    }}>
      Повторить загрузку очереди
    </Button>
  ) : (
    <div className="mb-3 flex shrink-0 gap-2">
      <PurchaseDecisionInboxButton
        className="min-w-0 flex-1"
        count={decisionQueue.length}
        loaded={inbox.queueLoaded}
        shortLabel="Решение"
        onPress={() => {
          setInboxLane('decision');
          inbox.open();
        }}
      />
      {isDirector ? (
        <PurchaseDecisionInboxButton
          className="min-w-0 flex-1"
          count={payQueue.length}
          loaded={inbox.queueLoaded}
          pendingLabel="На оплату"
          emptyLabel="Заявок на оплату нет"
          shortLabel="Оплата"
          tone="success"
          onPress={() => {
            setInboxLane('pay');
            inbox.open();
          }}
        />
      ) : null}
    </div>
  );

  const listPane = (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
      <PurchaseAdminNav />
      {reviewButton}
      <PurchaseDecisionModal
        isOpen={inbox.isOpen}
        queue={(focusedLane ?? inboxLane) === 'pay' ? payQueue : decisionQueue}
        isLoading={inbox.queueLoading}
        initialPurchaseId={inbox.focusId}
        onDecided={inbox.handleDecided}
        onOpenChange={inbox.setOpen}
      />
      <PurchaseCreateChoiceModal isOpen={createOpen} onOpenChange={setCreateOpen} />
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <div className="w-full min-w-0 sm:w-56">
              <DocumentsFlowTextFilter
                aria-label="Поиск по заявкам"
                placeholder="Номер или название"
                value={searchDraft}
                onChange={setSearchDraft}
              />
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <TextField aria-label="Скрывать заявки дешевле суммы" className="w-28">
                <Input
                  inputMode="numeric"
                  placeholder="Цена от"
                  value={minAmountDraft}
                  onChange={(event) => setMinAmountDraft(event.target.value)}
                />
              </TextField>
              <div className="hidden lg:contents">
                <Checkbox
                  isSelected={filters.overdue}
                  onChange={handleOverdueFilter}
                >
                  <Checkbox.Content>
                    <Checkbox.Control>
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                    <span className="text-sm">Просроченные</span>
                  </Checkbox.Content>
                </Checkbox>
              </div>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <ButtonIcon
              label="Обновить список"
              size="sm"
              variant="secondary"
              isPending={loading}
              onPress={handleRefresh}
            >
              <ArrowRotateRight className="size-4" />
            </ButtonIcon>
            <Button variant="primary" size="sm" onPress={() => setCreateOpen(true)}>
              Создать заявку
            </Button>
          </div>
        </div>

        <TagGroup
          aria-label="Фильтр заявок"
          variant="surface"
          className="shrink-0"
          selectionMode="single"
          selectedKeys={selectedGroup ? new Set([selectedGroup]) : new Set()}
          onSelectionChange={handleStatusesFilter}
        >
          <TagGroup.List className="flex flex-wrap gap-1.5">
            {PURCHASE_LIST_GROUPS.map((group) => (
              <Tag key={group.id} id={group.id} textValue={group.label}>
                {group.label}
              </Tag>
            ))}
          </TagGroup.List>
        </TagGroup>

        {error ? (
          <p className="text-danger shrink-0 text-sm" role="alert">{error}</p>
        ) : null}

        <div className="flex w-full min-w-0 flex-col lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {tableBody}
        </div>

        {!loading && items.length > 0 ? (
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalItems={total}
            itemsPerPage={pageSize}
            isLoading={loading}
            onPageChange={(nextPage) => void dispatch(fetchPurchaseList({ page: nextPage }))}
          />
        ) : null}
      </Widget>
    </div>
  );

  if (!isReady) {
    return null;
  }

  if (!isLg) {
    if (selectedId) {
      return (
        <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
          <div className="documents-flow-detail-panel rounded-none flex min-h-0 flex-1 flex-col overflow-hidden">
            <PurchaseDetail purchaseId={selectedId} onBack={handleCloseDetail} />
          </div>
        </div>
      );
    }

    return <div className="w-full">{listPane}</div>;
  }

  return (
    <>
      {listPane}
      {selectedId ? (
        <AppAside widthKey="app-layout:aside-width:purchases">
          <div className="documents-flow-detail-panel flex h-full min-h-0 flex-col">
            <PurchaseDetail
              purchaseId={selectedId}
              detailPanelToggle={<PurchaseDetailPanelToggle onClose={handleCloseDetail} />}
            />
          </div>
        </AppAside>
      ) : null}
    </>
  );
}

