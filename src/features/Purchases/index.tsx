'use client';

import { FileText } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Input, Label, ListBox, Select, Spinner, Table, TextField } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { AppAside } from '@/features/AppSidebar/AppAside';
import '@/features/DocumentsFlow/documentsFlowResizable.css';
import { formatDate } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { purchaseFiltersChanged } from '@/redux/purchases/purchasesSlice';
import { fetchPurchaseList } from '@/redux/purchases/purchasesThunk';

import { PurchaseDetail } from './PurchaseDetail';
import { PurchaseDirectorView } from './PurchaseDirectorView';
import { PurchaseAdminNav } from './components/PurchaseAdminNav';
import { PurchaseDetailPanelToggle } from './components/PurchaseDetailPanelToggle';
import { PurchaseProgressCell } from './components/PurchaseProgressCell';
import { PURCHASE_STATUS_CHOICES } from './constants';
import { PurchaseDecisionModal } from './modals/PurchaseDecisionModal';
import { PurchaseDecisionInboxButton, useOpenDecisionFromUrl, usePurchaseDecisionInbox } from './usePurchaseDecisionInbox';
import { usePurchaseAccess } from './usePurchaseAccess';
import { formatPurchaseNumber, isPurchaseOverdue } from './utils';

const ALL_OPTION = { value: '', label: '— Все —' };

function parsePurchaseId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

export default function Purchases() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedId = useMemo(
    () => parsePurchaseId(searchParams.get('purchase')),
    [searchParams],
  );
  const [isLg, setIsLg] = useState(false);
  const [isReady, setReady] = useState(false);
  const { items, page, pageSize, total, filters, loading, error } = useAppSelector((state) => state.purchases);
  /*
   * Сплит-вид — тому, кто видит все заявки: ему нужны фильтр по статусам,
   * департамент в строке и панель разбора. Автор видит только свои, и колонка
   * «Департамент» для него шум.
   *
   * Прежде здесь спрашивали «ты директор закупок», и второй разбирающий в
   * маршруте потребовал бы правки фронта. Теперь вопрос один — область видимости.
   */
  const { can, isLoaded: isAccessLoaded, roles } = usePurchaseAccess();
  const seesEverything = can('VIEW_ALL');
  /** Согласант без VIEW_ALL: очередь чужих заявок. Автор без роли модуля — только свои. */
  const hasDecisionRole = roles.length > 0;

  const [searchDraft, setSearchDraft] = useState(filters.search);
  const inbox = usePurchaseDecisionInbox({
    enabled: isAccessLoaded && !seesEverything && hasDecisionRole,
    onDecided: () => {
      void dispatch(fetchPurchaseList({ page, filters }));
    },
  });
  useOpenDecisionFromUrl(
    inbox.open,
    isReady && isLg && !seesEverything && hasDecisionRole ? selectedId : null,
  );

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsLg(query.matches);
    sync();
    setReady(true);
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  const syncUrl = useCallback(
    (purchaseId: number | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (purchaseId) {
        params.set('purchase', String(purchaseId));
      } else {
        params.delete('purchase');
      }
      const query = params.toString();
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  useEffect(() => {
    // Сплит сам грузит список со своим фильтром. Общий запрос без статусов
    // приходит первым и мелькает чужими черновиками, пока директорский не сменит.
    if (!isAccessLoaded || seesEverything) {
      return;
    }
    void dispatch(fetchPurchaseList());
  }, [dispatch, isAccessLoaded, seesEverything]);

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

  const handlePageChange = useCallback(
    (nextPage: number) => {
      void dispatch(fetchPurchaseList({ page: nextPage }));
    },
    [dispatch],
  );

  const handleStatusChange = useCallback(
    (nextValue: Key | null) => {
      const status = nextValue ? String(nextValue) : '';
      dispatch(purchaseFiltersChanged({ status }));
      void dispatch(fetchPurchaseList({ page: 1, filters: { status } }));
    },
    [dispatch],
  );

  const tableContent = useMemo(() => {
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
            <EmptyState.Media variant="icon">
              <FileText className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Заявок пока нет</EmptyState.Title>
            <EmptyState.Description>
              Создайте первую заявку на закупку.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <Table>
        <Table.ScrollContainer>
          <Table.Content aria-label="Список заявок на закупку">
            <Table.Header>
              <Table.Column isRowHeader>№</Table.Column>
              <Table.Column>Название</Table.Column>
              {seesEverything ? <Table.Column>Департамент</Table.Column> : null}
              <Table.Column className="w-[180px]">Прогресс</Table.Column>
              <Table.Column>Сумма, ₽</Table.Column>
              <Table.Column>Срок</Table.Column>
              <Table.Column>Исполнитель</Table.Column>
            </Table.Header>
            <Table.Body>
              {items.map((item) => {
                const overdue = isPurchaseOverdue(item.dueDate, item.status.value);
                return (
                  <Table.Row
                    key={item.id}
                    id={String(item.id)}
                    className={[
                      'cursor-pointer',
                      item.id === selectedId ? '[&_td]:!bg-accent/7 hover:[&_td]:!bg-accent/7' : '',
                    ].filter(Boolean).join(' ')}
                    onAction={() => syncUrl(item.id)}
                  >
                    <Table.Cell className="text-muted text-xs">{item.id}</Table.Cell>
                    <Table.Cell className="font-medium">{item.title}</Table.Cell>
                    {seesEverything ? (
                      <Table.Cell className="text-muted text-sm">{item.organization.name ?? '—'}</Table.Cell>
                    ) : null}
                    <Table.Cell><PurchaseProgressCell currentStage={item.currentStage} stages={item.stages} status={item.status} /></Table.Cell>
                    <Table.Cell className="text-sm tabular-nums">{formatPurchaseNumber(item.totalAmount)}</Table.Cell>
                    <Table.Cell className={overdue ? 'text-danger text-sm font-medium' : 'text-muted text-sm'}>
                      {item.dueDate ? formatDate(item.dueDate) : '—'}
                      {overdue ? ' (просрочено)' : ''}
                    </Table.Cell>
                    <Table.Cell className="text-muted text-sm">{item.executor?.name ?? '—'}</Table.Cell>
                  </Table.Row>
                );
              })}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
    );
  }, [items, loading, selectedId, seesEverything, syncUrl]);

  // Пока полномочия не пришли, вид не выбираем: иначе экран мигнёт списком автора
  // и тут же сменится сплитом.
  if (!isAccessLoaded) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  // Сплит-вид со всплывающей панелью, тогглами согласования и разбором заявок
  if (seesEverything) {
    return <PurchaseDirectorView />;
  }

  if (!isReady) {
    return null;
  }

  if (!isLg && selectedId) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
        <div className="documents-flow-detail-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-none">
          <PurchaseDetail purchaseId={selectedId} onBack={() => syncUrl(null)} />
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
        <PurchaseAdminNav />
        {hasDecisionRole ? (
          <>
            <PurchaseDecisionInboxButton
              count={inbox.queue.length}
              loaded={inbox.queueLoaded}
              loading={inbox.queueLoading}
              onPress={() => inbox.open()}
            />
            <PurchaseDecisionModal
              isOpen={inbox.isOpen}
              queue={inbox.queue}
              isLoading={inbox.queueLoading}
              initialPurchaseId={inbox.focusId}
              onDecided={inbox.handleDecided}
              onOpenChange={inbox.setOpen}
              onPurchaseUpdated={inbox.handlePurchaseUpdated}
            />
          </>
        ) : null}
        <Widget className="w-full">
          <Widget.Header className="flex h-auto flex-col gap-4 py-3 sm:flex-row sm:items-end sm:justify-between">
            <Widget.Title>Закупки</Widget.Title>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" size="sm" onPress={() => router.push('/purchases/new')}>
              Создать заявку
              </Button>
            </div>
          </Widget.Header>

          <Widget.Content className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <TextField>
                <Label>Поиск</Label>
                <Input
                  aria-label="Поиск"
                  value={searchDraft}
                  onChange={(event) => setSearchDraft(event.target.value)}
                  placeholder="Номер или название"
                />
              </TextField>

              <Select
                className="w-full"
                value={filters.status || null}
                onChange={handleStatusChange}
                aria-label="Статус"
              >
                <Label>Статус</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox aria-label="Список статусов">
                    <ListBox.Item id={ALL_OPTION.value} textValue={ALL_OPTION.label}>
                      {ALL_OPTION.label}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                    {PURCHASE_STATUS_CHOICES.map((choice) => (
                      <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                        {choice.label}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
            </div>

            <Widget.Description>Всего заявок: {total}</Widget.Description>

            {error ? (
              <div className="text-danger text-sm" role="alert">
                {error}
              </div>
            ) : null}

            {tableContent}
          </Widget.Content>

          {totalPages > 1 ? (
            <Widget.Footer>
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                totalItems={total}
                itemsPerPage={pageSize}
                isLoading={loading}
                onPageChange={handlePageChange}
              />
            </Widget.Footer>
          ) : null}
        </Widget>
      </div>
      {isLg && selectedId ? (
        <AppAside>
          <div className="documents-flow-detail-panel flex h-full min-h-0 flex-col">
            <PurchaseDetail
              purchaseId={selectedId}
              detailPanelToggle={<PurchaseDetailPanelToggle onClose={() => syncUrl(null)} />}
            />
          </div>
        </AppAside>
      ) : null}
    </>
  );
}
