'use client';

import { Calendar, Hierarchy, ListUl, Person } from '@gravity-ui/icons';
import { Button, Input, Spinner, Table, Tag, TagGroup, TextField, Tooltip } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Selection } from 'react-aria-components';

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
  fetchPurchaseDetail,
  fetchPurchaseList,
  purgePurchase,
} from '@/redux/purchases/purchasesThunk';
import type { PurchaseListItem } from '@/types/features/purchases';

import { PurchaseDetail } from '../PurchaseDetail';
import { PurchaseAdminNav } from '../components/PurchaseAdminNav';
import { PurchaseDecisionInboxButton } from '../components/PurchaseDecisionInboxButton';
import { PurchaseDetailPanelToggle } from '../components/PurchaseDetailPanelToggle';
import { PurchaseProgressCell } from '../components/PurchaseProgressCell';
import {
  ADMIN_DEFAULT_FILTER,
  ADMIN_FILTER_STORAGE_KEY,
  ADMIN_STATUS_VALUES,
  DIRECTOR_DEFAULT_FILTER,
  DIRECTOR_FILTER_STORAGE_KEY,
  DIRECTOR_STATUS_VALUES,
  PURCHASE_LIST_GROUPS,
} from '../constants';
import { usePurchaseAccess } from '../hooks/usePurchaseAccess';
import { useOpenDecisionFromUrl, usePurchaseDecisionInbox } from '../hooks/usePurchaseDecisionInbox';
import { PurchaseDecisionModal } from '../modals/PurchaseDecisionModal';
import { formatPurchaseAmount, formatPurchaseNumber, isDirectorPayHandoff, isPurchaseOverdue } from '../utils/utils';

function parsePurchaseId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

function filterStorage(isAdmin: boolean) {
  return isAdmin
    ? { key: ADMIN_FILTER_STORAGE_KEY, allowed: ADMIN_STATUS_VALUES, fallback: ADMIN_DEFAULT_FILTER }
    : { key: DIRECTOR_FILTER_STORAGE_KEY, allowed: DIRECTOR_STATUS_VALUES, fallback: DIRECTOR_DEFAULT_FILTER };
}

/** Выбор переживает перезагрузку. Ошибки квоты/приватного режима молча глотаем. */
function persistListFilter(isAdmin: boolean, statuses: string[], minAmount: number | null) {
  try {
    localStorage.setItem(filterStorage(isAdmin).key, JSON.stringify({ statuses, minAmount }));
  } catch {
    // localStorage недоступен — фильтр просто не переживёт перезагрузку
  }
}

/** Сохранённый фильтр или дефолт; битый JSON и неизвестные статусы отбрасываются. */
function readListFilter(isAdmin: boolean): { statuses: string[]; minAmount: number | null } {
  const { key, allowed, fallback } = filterStorage(isAdmin);
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(key) ?? '');
    const saved = raw as { statuses?: unknown; minAmount?: unknown };
    return {
      statuses: Array.isArray(saved.statuses)
        ? saved.statuses.filter((s): s is string => typeof s === 'string' && allowed.includes(s))
        : fallback.statuses,
      minAmount: typeof saved.minAmount === 'number' && saved.minAmount > 0 ? saved.minAmount : null,
    };
  } catch {
    return { ...fallback };
  }
}

/**
 * Список тех, кто видит все заявки (VIEW_ALL: директор, отдел закупок,
 * финдиректор). Справа та же карточка, что у автора. На узком экране она
 * занимает экран. Ховер по названию — тултип «кто создал + обоснование».
 */
export function PurchaseResponsibleList() {
  const dispatch = useAppDispatch();
  const router = useRouter();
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

  const inbox = usePurchaseDecisionInbox({
    onDecided: (purchaseId) => {
      void dispatch(fetchPurchaseList({ page, filters }));
      if (selectedId === purchaseId) {
        void dispatch(fetchPurchaseDetail(purchaseId));
      }
    },
  });
  useOpenDecisionFromUrl(inbox.open, isReady && (isLg || selectedId == null) ? selectedId : null);

  const payQueue = useMemo(
    () => (isDirector ? inbox.queue.filter(isDirectorPayHandoff) : []),
    [inbox.queue, isDirector],
  );
  const decisionQueue = useMemo(
    () => (isDirector ? inbox.queue.filter((item) => !isDirectorPayHandoff(item)) : inbox.queue),
    [inbox.queue, isDirector],
  );

  useEffect(() => {
    if (inbox.focusId == null) {
      return;
    }
    setInboxLane(payQueue.some((item) => item.id === inbox.focusId) ? 'pay' : 'decision');
  }, [inbox.focusId, payQueue]);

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

  const handleSelect = useCallback(
    (purchaseId: number) => {
      syncUrl(purchaseId);
    },
    [syncUrl],
  );

  const handleCloseDetail = useCallback(() => {
    syncUrl(null);
  }, [syncUrl]);

  const allowedStatuses = isAdmin ? ADMIN_STATUS_VALUES : DIRECTOR_STATUS_VALUES;
  const selectedGroup = useMemo(() => {
    const current = [...filters.statuses].sort().join(',');
    return PURCHASE_LIST_GROUPS.find((group) => {
      const mine = group.statuses.filter((status) => allowedStatuses.includes(status)).sort().join(',');
      return mine !== '' && mine === current;
    })?.id ?? null;
  }, [allowedStatuses, filters.statuses]);

  const handleStatusesFilter = useCallback(
    (keys: Selection) => {
      const id = keys === 'all' ? null : [...keys][0];
      const group = PURCHASE_LIST_GROUPS.find((item) => item.id === id);
      const statuses = group
        ? group.statuses.filter((status) => allowedStatuses.includes(status))
        : [];
      persistListFilter(isAdmin, statuses, filters.minAmount);
      dispatch(purchaseFiltersChanged({ statuses }));
      void dispatch(fetchPurchaseList({ page: 1, filters: { statuses } }));
    },
    [allowedStatuses, dispatch, filters.minAmount, isAdmin],
  );

  // Debounce порога цены — как у поиска (автоприменение)
  useEffect(() => {
    const handle = setTimeout(() => {
      const parsed = Number(minAmountDraft.replace(/\s/g, '').replace(',', '.'));
      const minAmount = minAmountDraft.trim() !== '' && Number.isFinite(parsed) && parsed > 0 ? parsed : null;
      if (minAmount !== filters.minAmount) {
        persistListFilter(isAdmin, filters.statuses, minAmount);
        dispatch(purchaseFiltersChanged({ minAmount }));
        void dispatch(fetchPurchaseList({ page: 1, filters: { minAmount } }));
      }
    }, 400);
    return () => clearTimeout(handle);
  }, [dispatch, filters.minAmount, filters.statuses, isAdmin, minAmountDraft]);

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
        <div className="flex justify-center py-16">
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
              <Table.Column isRowHeader className="w-[64px]">№</Table.Column>
              <Table.Column className="min-w-0">Название</Table.Column>
              <Table.Column className="w-[130px]">Цена, ₽</Table.Column>
              <Table.Column className="w-[180px]">Прогресс</Table.Column>
              <Table.Column className="w-[110px]">Срок</Table.Column>
              {isAdmin ? <Table.Column className="w-[110px]" /> : null}
            </Table.Header>
            <Table.Body>
              {items.map((item, index) => {
                const overdue = isPurchaseOverdue(item.dueDate, item.status.value);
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
                    <Table.Cell className="min-w-0 font-medium">
                      {/* Ховер: кто создал + обоснование */}
                      <Tooltip delay={300}>
                        <Tooltip.Trigger className="block max-w-[420px] cursor-pointer text-left">
                          <span className="min-w-0 truncate underline-offset-2 group-hover/row:underline">{item.title}</span>
                        </Tooltip.Trigger>
                        <Tooltip.Content className="max-w-[95vw]" placement="top">
                          <div className="w-96 max-w-full space-y-2.5 p-1.5">
                            {/* Шапка: полное название (в колонке обрезается) + классификация */}
                            <div>
                              <div className="text-sm font-semibold leading-snug break-words">{item.title}</div>
                              <div className="mt-0.5 text-xs opacity-60">
                                {[
                                  `№${item.id}`,
                                  item.category?.name,
                                  item.law?.label,
                                  item.method?.label,
                                ].filter(Boolean).join(' · ')}
                              </div>
                            </div>

                            <div className="h-px bg-current opacity-15" />

                            {/* Автор + должность */}
                            <div className="flex items-start gap-2 text-sm">
                              <Person className="mt-0.5 size-4 shrink-0 opacity-50" />
                              <div className="min-w-0">
                                <div className="font-medium">{item.createdBy?.name ?? '—'}</div>
                                {item.createdBy?.position ? (
                                  <div className="text-xs opacity-60">{item.createdBy.position}</div>
                                ) : null}
                              </div>
                            </div>

                            {/* Департамент: в таблице колонки нет, полный путь виден только здесь */}
                            <div className="flex items-start gap-2 text-sm">
                              <Hierarchy className="mt-0.5 size-4 shrink-0 opacity-50" />
                              <span className="min-w-0 break-words">
                                {item.organization.path ?? item.organization.name ?? '—'}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 text-sm">
                              <ListUl className="size-4 shrink-0 opacity-50" />
                              <span>
                                {item.itemsCount} поз. ·{' '}
                                <span className="font-semibold">{formatPurchaseAmount(item.totalAmount)}</span>
                              </span>
                            </div>

                            {item.createdAt ? (
                              <div className="flex items-center gap-2 text-sm">
                                <Calendar className="size-4 shrink-0 opacity-50" />
                                <span>создана {formatDate(item.createdAt)}</span>
                              </div>
                            ) : null}

                            <div className="h-px bg-current opacity-15" />

                            <div>
                              <div className="mb-1 text-xs font-medium uppercase tracking-wide opacity-60">
                                Описание
                              </div>
                              <p className="line-clamp-6 whitespace-pre-wrap break-words text-sm leading-relaxed">
                                {item.description?.trim() || '—'}
                              </p>
                            </div>
                          </div>
                        </Tooltip.Content>
                      </Tooltip>
                    </Table.Cell>
                    <Table.Cell className="text-sm tabular-nums">{formatPurchaseNumber(item.totalAmount)}</Table.Cell>
                    <Table.Cell><PurchaseProgressCell currentStage={item.currentStage} stages={item.stages} status={item.status} withCounter /></Table.Cell>
                    <Table.Cell className={cn('whitespace-nowrap text-sm', overdue ? 'text-danger font-medium' : 'text-muted')}>
                      {item.dueDate ? formatDate(item.dueDate) : '—'}
                      {overdue ? ' (просрочено)' : ''}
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

  const reviewButton = (
    <div className="mb-3 flex shrink-0 gap-2">
      <PurchaseDecisionInboxButton
        className="min-w-0 flex-1"
        count={decisionQueue.length}
        loaded={inbox.queueLoaded}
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
        queue={inboxLane === 'pay' ? payQueue : decisionQueue}
        isLoading={inbox.queueLoading}
        initialPurchaseId={inbox.focusId}
        onDecided={inbox.handleDecided}
        onOpenChange={inbox.setOpen}
      />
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
            <TextField aria-label="Скрывать заявки дешевле суммы" className="w-28 shrink-0">
              <Input
                inputMode="numeric"
                placeholder="Цена от"
                value={minAmountDraft}
                onChange={(event) => setMinAmountDraft(event.target.value)}
              />
            </TextField>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button variant="primary" size="sm" onPress={() => router.push('/purchases/new')}>
              Создать заявку
            </Button>
          </div>
        </div>

        <TagGroup
          aria-label="Фильтр заявок"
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

        <div className="w-full min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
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
        <AppAside>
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

