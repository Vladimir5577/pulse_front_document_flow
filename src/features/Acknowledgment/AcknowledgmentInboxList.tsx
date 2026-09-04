'use client';

import { ArrowRotateRight, CircleCheck, Funnel, Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Chip, ListBox, Select, Spinner } from '@heroui/react';
import { EmptyState, Segment, Widget } from '@heroui-pro/react';
import type { ReactNode } from 'react';
import { useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { Pagination } from '@/components/Pagination';
import { useDocumentsFlowBreakpoints } from '@/features/DocumentsFlow/DocumentsFlowDataGrid/useDocumentsFlowBreakpoints';
import { useVisibleDocumentsFlowColumns } from '@/features/DocumentsFlow/DocumentsFlowDataGrid/useVisibleDocumentsFlowColumns';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchAckCategories, fetchAckMyDocuments } from '@/redux/acknowledgment/acknowledgmentThunk';

import { ACK_INBOX_GRID_COLUMNS } from './acknowledgmentInboxGridColumns';
import { AcknowledgmentGroupedDocumentsGrid } from './AcknowledgmentGroupedDocumentsGrid';
import { AcknowledgmentNav } from './AcknowledgmentNav';
import { ACK_MY_HISTORY_PAGE_SIZE } from './constants';

type InboxTab = 'pending' | 'history';

type AcknowledgmentInboxListProps = {
  detailPanelToggle?: ReactNode;
  selectedDocumentId: number | null;
  onSelectDocument: (documentId: number) => void;
};

export function AcknowledgmentInboxList({
  detailPanelToggle,
  selectedDocumentId,
  onSelectDocument,
}: AcknowledgmentInboxListProps) {
  const dispatch = useAppDispatch();
  const { myItems, myTotal, myPage, myLoading, myError, categories } = useAppSelector(
    (state) => state.acknowledgment,
  );
  const [tab, setTab] = useState<InboxTab>('pending');
  const [nameDraft, setNameDraft] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    void dispatch(fetchAckCategories());
  }, [dispatch]);

  useEffect(() => {
    void dispatch(fetchAckMyDocuments({ history: tab === 'history', page: 1 }));
  }, [dispatch, tab]);

  const visibleItems = useMemo(() => {
    const query = nameDraft.trim().toLowerCase();
    return myItems.filter((item) => {
      if (categoryId && item.category?.id !== categoryId) return false;
      if (query && !item.title.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [categoryId, myItems, nameDraft]);

  const handleRefresh = () => {
    void dispatch(fetchAckMyDocuments({ history: tab === 'history', page: tab === 'history' ? myPage : 1 }));
  };

  const handleResetFilters = () => {
    setNameDraft('');
    setCategoryId(null);
  };

  const breakpoints = useDocumentsFlowBreakpoints();
  const columns = useVisibleDocumentsFlowColumns(ACK_INBOX_GRID_COLUMNS, breakpoints);
  const totalPages = Math.max(1, Math.ceil(myTotal / ACK_MY_HISTORY_PAGE_SIZE));
  const advancedCount = (nameDraft.trim() ? 1 : 0) + (categoryId ? 1 : 0);
  const selectedCategory = categories.find((category) => category.id === categoryId);

  return (
    <div
      className={cn(
        'flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:pl-6 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden',
        selectedDocumentId != null ? 'pr-0' : 'md:pr-6',
      )}
    >
      <Widget
        className={cn(
          'flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden',
          selectedDocumentId != null && 'rounded-e-none',
        )}
      >
        <AcknowledgmentNav className="shrink-0" />

        <div className="flex shrink-0 flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
          <p className="text-muted hidden text-sm lg:block">Всего: {myTotal}</p>
          <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
            {filtersOpen && categories.length > 0 && tab === 'pending' ? (
              <Select
                className="order-2 min-w-0 w-full sm:order-none sm:w-52 sm:flex-none"
                placeholder="Все категории"
                value={categoryId ? String(categoryId) : null}
                onChange={(next: Key | null) => {
                  const raw = next ? String(next) : '';
                  setCategoryId(raw && raw !== 'all' ? Number(raw) : null);
                }}
                aria-label="Категория"
              >
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    <ListBox.Item id="all" textValue="Все категории">
                      Все категории
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                    {categories.map((category) => (
                      <ListBox.Item key={category.id} id={String(category.id)} textValue={category.name}>
                        {category.name}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
            ) : null}
            <div className="order-1 flex min-w-0 items-center justify-end gap-2 sm:order-none">
              <div className="min-w-0 flex-1 sm:w-64 sm:flex-none">
                <DocumentsFlowTextFilter
                  aria-label="Поиск по названию"
                  placeholder="Название"
                  value={nameDraft}
                  onChange={setNameDraft}
                />
              </div>
              <div className="relative shrink-0">
                <ButtonIcon
                  label="Фильтры"
                  size="md"
                  variant={filtersOpen ? 'secondary' : 'ghost'}
                  onPress={() => setFiltersOpen((open) => !open)}
                >
                  <Funnel className="text-accent size-4" />
                </ButtonIcon>
                {advancedCount > 0 ? (
                  <span className="bg-accent text-accent-foreground pointer-events-none absolute -top-0.5 -end-0.5 flex size-4 items-center justify-center rounded-full text-[10px] font-semibold">
                    {advancedCount}
                  </span>
                ) : null}
              </div>
              <ButtonIcon
                label={advancedCount > 0 ? 'Сбросить всё' : 'Обновить список'}
                size="md"
                variant="secondary"
                isPending={myLoading}
                onPress={advancedCount > 0 ? handleResetFilters : handleRefresh}
              >
                <ArrowRotateRight className="size-4" />
              </ButtonIcon>
              {detailPanelToggle}
            </div>
          </div>
        </div>

        <Segment
          aria-label="Мои документы"
          className="w-full shrink-0"
          selectedKey={tab}
          size="sm"
          onSelectionChange={(key) => {
            setTab(String(key) as InboxTab);
            setCategoryId(null);
          }}
        >
          <Segment.Item id="pending" className="min-w-fit flex-1">
            Нужно отметить
          </Segment.Item>
          <Segment.Item id="history" className="min-w-fit flex-1">
            История
          </Segment.Item>
        </Segment>

        {selectedCategory ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Chip className="max-w-full pe-1" color="accent" size="sm" variant="soft">
              <Chip.Label className="truncate">Категория: {selectedCategory.name}</Chip.Label>
              <ButtonIcon
                label={`Убрать фильтр: ${selectedCategory.name}`}
                className="text-inherit max-h-4 max-w-4 min-h-4 min-w-4 shrink-0 hover:bg-transparent"
                size="sm"
                variant="ghost"
                onPress={() => setCategoryId(null)}
              >
                <Xmark className="size-3" />
              </ButtonIcon>
            </Chip>
          </div>
        ) : null}

        <div className="w-full min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {myLoading && myItems.length === 0 ? (
            <div className="flex h-full min-h-48 items-center justify-center">
              <Spinner color="accent" size="lg" />
            </div>
          ) : null}

          {myError ? (
            <p className="text-danger text-sm" role="alert">
              {myError}
            </p>
          ) : null}

          {!myLoading && visibleItems.length === 0 ? (
            <EmptyState>
              <EmptyState.Header>
                <EmptyState.Media variant="icon">
                  <CircleCheck className="size-6" />
                </EmptyState.Media>
                <EmptyState.Title>
                  {tab === 'pending' ? 'Отмечать нечего' : 'История пуста'}
                </EmptyState.Title>
                <EmptyState.Description>
                  {tab === 'pending'
                    ? 'Нет документов, которые ждут вашей отметки.'
                    : 'Здесь появятся документы, с которыми вы уже ознакомились.'}
                </EmptyState.Description>
              </EmptyState.Header>
            </EmptyState>
          ) : null}

          {visibleItems.length > 0 ? (
            <AcknowledgmentGroupedDocumentsGrid
              ariaLabel="Документы к ознакомлению"
              columns={columns}
              documents={visibleItems}
              selectedDocumentId={selectedDocumentId}
              onSelectDocument={onSelectDocument}
            />
          ) : null}
        </div>

        {tab === 'history' && myTotal > ACK_MY_HISTORY_PAGE_SIZE ? (
          <Pagination
            currentPage={myPage}
            totalPages={totalPages}
            totalItems={myTotal}
            itemsPerPage={ACK_MY_HISTORY_PAGE_SIZE}
            isLoading={myLoading}
            onPageChange={(page) => void dispatch(fetchAckMyDocuments({ history: true, page }))}
          />
        ) : null}
      </Widget>
    </div>
  );
}
