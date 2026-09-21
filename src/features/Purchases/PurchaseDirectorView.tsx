'use client';

import { ArrowLeft, Calendar, Hierarchy, ListUl, Person, Printer } from '@gravity-ui/icons';
import { Button, Chip, Input, Label, Spinner, Table, Tag, TagGroup, TextField, Tooltip } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { Resizable } from '@heroui-pro/react/resizable';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Selection } from 'react-aria-components';

import { ButtonIcon } from '@/components/ButtonIcon';
import { WikiText } from '@/components/WikiText';
import { useConfirm } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { toast } from '@/components/Toast';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import '@/features/DocumentsFlow/documentsFlowResizable.css';
import { cn, formatDate } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchPurchaseCategories } from '@/redux/purchases/purchaseCategoriesThunk';
import { purchaseDetailCleared, purchaseFiltersChanged } from '@/redux/purchases/purchasesSlice';
import {
  fetchPurchaseDetail,
  fetchPurchaseList,
  purgePurchase,
  transitionPurchase,
} from '@/redux/purchases/purchasesThunk';
import type { PurchaseListItem } from '@/types/features/purchases';

import { PurchaseMemoDownloadButton } from './PurchaseMemoDownloadButton';
import { PurchaseMemoModal } from './PurchaseMemoModal';
import { PurchaseAdminNav } from './components/PurchaseAdminNav';
import { PurchaseDetailPanelToggle } from './components/PurchaseDetailPanelToggle';
import { PurchaseDecisionModal } from './modals/PurchaseDecisionModal';
import { usePurchaseAccess } from './usePurchaseAccess';
import { PurchaseDecisionInboxButton, usePurchaseDecisionInbox } from './usePurchaseDecisionInbox';
import { PurchaseProgressCell } from './components/PurchaseProgressCell';
import { StatusChip } from './components/StatusChip';
import { buildPurchaseMemoHtmlForDetail } from './printPurchaseMemo';
import {
  ADMIN_DEFAULT_FILTER,
  ADMIN_FILTER_STORAGE_KEY,
  ADMIN_STATUS_VALUES,
  DIRECTOR_DEFAULT_FILTER,
  DIRECTOR_FILTER_STORAGE_KEY,
  DIRECTOR_STATUS_VALUES,
  PURCHASE_STATUS_CHOICES,
} from './constants';
import { formatPurchaseAmount, formatPurchaseNumber, isPurchaseOverdue, purchaseDecisionActionLabel } from './utils';

const DETAIL_MIN_SIZE = 32;
const DETAIL_DEFAULT_SIZE = 42;
const DETAIL_MAX_SIZE = 72;
const LIST_DEFAULT_SIZE = 100 - DETAIL_DEFAULT_SIZE;

function parsePurchaseId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

/** Теги фильтра: директор — без черновиков; админ — все статусы, включая чужие DRAFT. */
function statusChoicesFor(isAdmin: boolean) {
  const allowed = isAdmin ? ADMIN_STATUS_VALUES : DIRECTOR_STATUS_VALUES;
  return PURCHASE_STATUS_CHOICES.filter((choice) => allowed.includes(choice.value));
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

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-y-0.5 border-b border-default/20 py-2 text-sm last:border-b-0 sm:grid-cols-[minmax(110px,150px)_1fr] sm:gap-x-3">
      <span className="text-muted font-medium">{label}</span>
      <span className="text-foreground break-words">{value}</span>
    </div>
  );
}

/**
 * Вид для тех, кто видит все заявки (полномочие VIEW_ALL: директор, отдел
 * закупок, финдиректор): сплит по паттерну «Обращений граждан».
 * Слева таблица (№, название, цена, департамент, срок, согласование-тоггл),
 * справа — всплывающая панель с краткими сведениями. Ховер по названию —
 * тултип «кто создал + обоснование».
 */
export function PurchaseDirectorView() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const confirmDialog = useConfirm();
  const { isAdmin } = usePurchaseAccess();
  const { items, page, pageSize, total, filters, loading, error, detail, detailLoading, actionLoading, categories, categoriesLoaded } =
    useAppSelector((state) => state.purchases);

  const selectedId = useMemo(
    () => parsePurchaseId(searchParams.get('purchase')),
    [searchParams],
  );
  const [isLg, setIsLg] = useState(false);
  const [isReady, setReady] = useState(false);
  const [searchDraft, setSearchDraft] = useState(filters.search);
  const [minAmountDraft, setMinAmountDraft] = useState(filters.minAmount !== null ? String(filters.minAmount) : '');

  const [memoOpen, setMemoOpen] = useState(false);

  const inbox = usePurchaseDecisionInbox({
    onDecided: (purchaseId) => {
      void dispatch(fetchPurchaseList({ page, filters }));
      if (selectedId === purchaseId) {
        void dispatch(fetchPurchaseDetail(purchaseId));
      }
    },
  });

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

  useEffect(() => {
    if (selectedId !== null) {
      void dispatch(fetchPurchaseDetail(selectedId));
    } else {
      dispatch(purchaseDetailCleared());
    }
  }, [dispatch, selectedId]);

  useEffect(() => {
    setMemoOpen(false);
  }, [selectedId]);

  useEffect(() => {
    if (!categoriesLoaded) {
      void dispatch(fetchPurchaseCategories());
    }
  }, [categoriesLoaded, dispatch]);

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

  const handleStatusesFilter = useCallback(
    (keys: Selection) => {
      const allowed = isAdmin ? ADMIN_STATUS_VALUES : DIRECTOR_STATUS_VALUES;
      const statuses = keys === 'all' ? [...allowed] : [...keys].map(String);
      persistListFilter(isAdmin, statuses, filters.minAmount);
      dispatch(purchaseFiltersChanged({ statuses }));
      void dispatch(fetchPurchaseList({ page: 1, filters: { statuses } }));
    },
    [dispatch, filters.minAmount, isAdmin],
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

  const handleApprove = useCallback((item: PurchaseListItem) => {
    inbox.open(item.id);
  }, [inbox]);

  const handleReject = useCallback((item: PurchaseListItem) => {
    inbox.open(item.id);
  }, [inbox]);

  /**
   * Отмена из панели: у директора это право на любом нефинальном статусе, и
   * гонять его для этого в отдельную страницу карточки незачем.
   */
  const handleCancel = useCallback(async (item: PurchaseListItem) => {
    const ok = await confirmDialog({
      title: `Отменить заявку №${item.id}?`,
      message: 'Заявка перейдёт в статус «Отменено». Это действие необратимо.',
      confirmLabel: 'Отменить заявку',
      danger: true,
    });
    if (!ok) {
      return;
    }

    try {
      await dispatch(transitionPurchase(item.id, 'cancel'));
      void dispatch(fetchPurchaseList({ page, filters }));
      toast.success('Заявка отменена');
    } catch {
      // apiFetch показывает toast
    }
  }, [confirmDialog, dispatch, filters, page]);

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
                      'cursor-pointer',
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
                          <span className="min-w-0 truncate">{item.title}</span>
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
                    <Table.Cell><PurchaseProgressCell currentStage={item.currentStage} status={item.status} withCounter /></Table.Cell>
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
    <PurchaseDecisionInboxButton
      count={inbox.queue.length}
      loaded={inbox.queueLoaded}
      loading={inbox.queueLoading}
      onPress={() => inbox.open()}
    />
  );

  const listPane = (
    <div className={cn(
      'flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:pl-6 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden',
      selectedId != null ? 'pr-0' : 'md:pr-6',
    )}>
      <PurchaseAdminNav />
      {reviewButton}
      <PurchaseDecisionModal
        isOpen={inbox.isOpen}
        queue={inbox.queue}
        isLoading={inbox.queueLoading}
        initialPurchaseId={inbox.focusId}
        onDecided={inbox.handleDecided}
        onOpenChange={inbox.setOpen}
        onPurchaseUpdated={inbox.handlePurchaseUpdated}
      />
      <Widget
        className={cn('flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden',
          selectedId != null ? 'rounded-r-none' : '',
        )}
      >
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

        {/* Статусы в ряд: клик выделяет/снимает, пустой выбор = показываются все */}
        <TagGroup
          aria-label="Показывать статусы"
          className="shrink-0"
          selectionMode="multiple"
          selectedKeys={new Set(filters.statuses)}
          onSelectionChange={handleStatusesFilter}
        >
          <TagGroup.List className="flex flex-wrap gap-1.5">
            {statusChoicesFor(isAdmin).map((choice) => (
              <Tag key={choice.value} id={choice.value} textValue={choice.label}>
                {choice.label}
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

  const selectedDetail = detail && detail.id === selectedId ? detail : null;
  const selectedMyTask = selectedDetail?.stages
    .flatMap((stage) => stage.tasks)
    .find((task) => task.id === selectedDetail.actions.activeTaskId);
  const selectedMyStage = selectedDetail?.stages.find((stage) =>
    stage.tasks.some((task) => task.id === selectedMyTask?.id),
  );
  const currentRow = selectedDetail ? items.find((item) => item.id === selectedDetail.id) : undefined;
  const memoHtml = selectedDetail
    ? buildPurchaseMemoHtmlForDetail(selectedDetail, categories)
    : '';

  const detailBody = (opts?: { onBack?: () => void; detailPanelToggle?: ReactNode }) => {
    if (selectedId === null) {
      return (
        <div className="text-muted flex h-full items-center justify-center p-6 text-center text-sm">
          Выберите заявку для просмотра
        </div>
      );
    }
    if (detailLoading && !selectedDetail) {
      return (
        <div className="relative flex h-full items-center justify-center py-16">
          {opts?.onBack ? (
            <div className="absolute left-4 top-4">
              <ButtonIcon label="Вернуться к списку" size="sm" variant="ghost" onPress={opts.onBack}>
                <ArrowLeft className="size-5" />
              </ButtonIcon>
            </div>
          ) : null}
          <Spinner size="lg" color="accent" />
        </div>
      );
    }
    if (!selectedDetail) {
      return (
        <div className="flex flex-col items-start gap-3 p-6">
          {opts?.onBack ? (
            <ButtonIcon label="Вернуться к списку" size="sm" variant="ghost" onPress={opts.onBack}>
              <ArrowLeft className="size-5" />
            </ButtonIcon>
          ) : null}
          <div className="text-muted text-sm">Заявка недоступна.</div>
        </div>
      );
    }

    const meta = [
      selectedDetail.category?.name,
      selectedDetail.law?.label,
      selectedDetail.method?.label,
      selectedDetail.createdAt ? formatDate(selectedDetail.createdAt) : null,
    ].filter(Boolean).join(' · ');

    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {/* Липкая шапка: тоггл/назад сверху, карточка ниже */}
        <div className="sticky top-0 z-10 shrink-0 px-4 pt-4">
          {(opts?.onBack || opts?.detailPanelToggle) ? (
            <div className="flex items-start gap-1 pb-3">
              {opts?.onBack ? (
                <ButtonIcon
                  className="-ml-1 mt-0.5 shrink-0"
                  label="Вернуться к списку"
                  size="sm"
                  variant="ghost"
                  onPress={opts.onBack}
                >
                  <ArrowLeft className="size-5" />
                </ButtonIcon>
              ) : null}
              {opts?.detailPanelToggle ? (
                <div className="flex shrink-0 pt-0.5">{opts.detailPanelToggle}</div>
              ) : null}
            </div>
          ) : null}
          <div className="border-border bg-default/30 rounded-xl border p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <h1 className="text-foreground truncate text-base font-semibold leading-tight sm:text-lg">
                  Заявка №{selectedDetail.id}
                </h1>
                {meta ? (
                  <p className="text-muted text-xs leading-snug break-words sm:text-sm">{meta}</p>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <StatusChip currentStage={selectedDetail.currentStage} status={selectedDetail.status} />
              </div>
            </div>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 py-3">
          {/* Карточка согласования */}
          <div className="border-border bg-default/30 shrink-0 rounded-xl border p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <Label>Согласование</Label>
                <p className="text-muted text-xs">
                  {selectedDetail.actions.canApproveTask
                    ? 'Сейчас ваша очередь — согласуйте или верните на доработку.'
                    : selectedDetail.currentStage
                      ? `Ждём: ${selectedDetail.currentStage.labels.join(', ') || selectedDetail.currentStage.title}`
                      : 'Маршрут пройден.'}
                </p>
              </div>
            </div>
            {(selectedDetail.actions.canApproveTask
              || selectedDetail.actions.canRejectTask
              || selectedDetail.actions.canCancel) && currentRow ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedDetail.actions.canApproveTask ? (
                    <Button size="sm" variant="primary" isPending={actionLoading}
                      onPress={() => void handleApprove(currentRow)}>
                      {purchaseDecisionActionLabel(
                        selectedMyStage?.purpose.value,
                        selectedMyTask?.title,
                        selectedMyTask?.assignmentType,
                      )}
                    </Button>
                  ) : null}
                  {selectedDetail.actions.canRejectTask ? (
                    <Button size="sm" variant="secondary" isPending={actionLoading}
                      onPress={() => void handleReject(currentRow)}>
                      Вернуть на доработку
                    </Button>
                  ) : null}
                  {selectedDetail.actions.canCancel && selectedDetail.status.value !== 'DRAFT' ? (
                    <Button size="sm" variant="ghost" className="text-danger" isPending={actionLoading}
                      onPress={() => void handleCancel(currentRow)}>
                      Отменить заявку
                    </Button>
                  ) : null}
                </div>
              ) : null}
          </div>

          {/* Сведения */}
          <Widget className="w-full shrink-0 !overflow-visible">
            <Widget.Header>
              <Widget.Title>Заявка</Widget.Title>
            </Widget.Header>
            <Widget.Content className="!overflow-visible">
              <InfoRow label="Цена" value={<span className="font-semibold">{formatPurchaseAmount(selectedDetail.totalAmount)}</span>} />
              <InfoRow label="Департамент" value={selectedDetail.organization.path ?? selectedDetail.organization.name ?? '—'} />
              <InfoRow label="Автор" value={selectedDetail.createdBy?.name ?? '—'} />
              <InfoRow
                label="Срок"
                value={
                  selectedDetail.dueDate
                    ? `${formatDate(selectedDetail.dueDate)}${isPurchaseOverdue(selectedDetail.dueDate, selectedDetail.status.value) ? ' (просрочено)' : ''}`
                    : '—'
                }
              />
              <InfoRow label="Категория" value={selectedDetail.category?.name ?? '—'} />
              <InfoRow label="Закон" value={selectedDetail.law?.label ?? '—'} />
              <InfoRow label="Способ закупки" value={selectedDetail.method?.label ?? '—'} />
              <InfoRow
                label="Позиций"
                value={
                  <span>
                    {selectedDetail.itemsCount}
                    {/* Состав урезан директором — иначе непонятно, почему сумма
                        не сходится с тем, что подавал автор. */}
                    {selectedDetail.items.some((item) => item.excluded || item.approvedQuantity !== null) ? (
                      <span className="text-muted ml-2 text-xs">
                        состав правил директор:{' '}
                        {selectedDetail.items.filter((item) => !item.excluded).length} из{' '}
                        {selectedDetail.items.length}
                      </span>
                    ) : null}
                  </span>
                }
              />
              <InfoRow
                label="Описание"
                value={
                  <span className="whitespace-pre-wrap break-words">
                    {selectedDetail.description?.trim()
                      ? <WikiText text={selectedDetail.description} />
                      : '—'}
                  </span>
                }
              />
            </Widget.Content>
          </Widget>

          {/* Маршрут: этап за этапом, кого ждали и кто фактически подписал.
              В узкой панели по чипу на этап — задачи внутри видно в карточке. */}
          {selectedDetail.stages.length > 0 ? (
            <Widget className="w-full shrink-0">
              <Widget.Header>
                <Widget.Title>
                  Маршрут{selectedDetail.route.name ? `: ${selectedDetail.route.name}` : ''}
                </Widget.Title>
              </Widget.Header>
              <Widget.Content>
                <div className="flex flex-wrap gap-1.5">
                  {selectedDetail.stages.map((stage) => {
                    const rejected = stage.tasks.some((task) => task.decision.value === 'REJECTED');
                    const done = stage.status.value === 'COMPLETED';
                    const decidedBy = [
                      ...new Set(
                        stage.tasks
                          .map((task) => task.decidedBy?.name)
                          .filter((name): name is string => Boolean(name)),
                      ),
                    ];

                    return (
                      <Chip
                        key={stage.id}
                        size="sm"
                        color={done ? 'success' : rejected ? 'danger' : stage.isActive ? 'accent' : 'default'}
                        variant="primary"
                        className={done || rejected ? 'text-white' : ''}
                        title={
                          decidedBy.length > 0
                            ? `Решили: ${decidedBy.join(', ')}`
                            : stage.awaitingAssignment
                              ? 'Ожидает назначения'
                              : undefined
                        }
                      >
                        {stage.title}
                        {done ? ' ✓' : ''}
                        {rejected ? ' ✕' : ''}
                        {stage.status.value === 'SKIPPED' ? ' —' : ''}
                      </Chip>
                    );
                  })}
                </div>
              </Widget.Content>
            </Widget>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onPress={() => router.push(`/purchases/${selectedDetail.id}`)}
            >
              Открыть полностью
            </Button>
            <Button
              size="sm"
              variant="secondary"
              aria-label="Печатная форма"
              onPress={() => setMemoOpen(true)}
            >
              <Printer className="size-4 text-foreground" />
            </Button>
            <PurchaseMemoDownloadButton html={memoHtml} purchaseId={selectedDetail.id} />
          </div>
          <PurchaseMemoModal
            html={memoHtml}
            isOpen={memoOpen}
            purchaseId={selectedDetail.id}
            onOpenChange={setMemoOpen}
          />
        </div>
      </div>
    );
  };

  if (!isReady) {
    return null;
  }

  if (!isLg) {
    if (selectedId) {
      return (
        <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
          <div className="documents-flow-detail-panel rounded-none flex min-h-0 flex-1 flex-col overflow-hidden">
            {detailBody({ onBack: handleCloseDetail })}
          </div>
        </div>
      );
    }

    return <div className="w-full">{listPane}</div>;
  }

  if (!selectedId) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
        {listPane}
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
      <Resizable
        autoSaveId="purchases:director-detail"
        className="documents-flow-resizable h-full min-h-0"
        orientation="horizontal"
      >
        <Resizable.Panel
          id="purchases-director-list"
          className="flex min-h-0 min-w-0 flex-col"
          defaultSize={LIST_DEFAULT_SIZE}
          minSize={100 - DETAIL_MAX_SIZE}
        >
          {listPane}
        </Resizable.Panel>

        <Resizable.Handle
          aria-label="Изменить ширину панели заявки"
          type="line"
          withIndicator
        />
        <Resizable.Panel
          id="purchases-director-detail"
          className="documents-flow-detail-panel rounded-none border-separator flex min-h-0 min-w-0 flex-col overflow-hidden border-l shadow-sm"
          defaultSize={DETAIL_DEFAULT_SIZE}
          maxSize={DETAIL_MAX_SIZE}
          minSize={DETAIL_MIN_SIZE}
        >
          {detailBody({
            detailPanelToggle: <PurchaseDetailPanelToggle onClose={handleCloseDetail} />,
          })}
        </Resizable.Panel>
      </Resizable>
    </div>
  );
}
