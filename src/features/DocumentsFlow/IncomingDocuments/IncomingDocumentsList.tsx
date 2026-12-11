'use client';

import {
  ArrowRotateRight,
  ArrowUpRightFromSquare,
  Check,
  ClockArrowRotateLeft,
  Copy,
  Eye,
  File,
  Funnel,
  LayoutSideContentRight,
  Link,
  PersonXmark,
  Xmark,
} from '@gravity-ui/icons';
import { Chip, Label, Spinner } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { toast } from '@/components/Toast';
import { formatDate } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setIncomingPage } from '@/redux/documentsFlow/documentsFlowSlice';
import {
  fetchIncomingDocument,
  fetchIncomingDocuments,
  leaveDocumentExecutor,
  updateIncomingRecipientStatus,
} from '@/redux/documentsFlow/documentsFlowThunk';
import type {
  IncomingDocumentListItemDto,
  IncomingDocumentsFilters,
} from '@/types/features/documentsFlow';

import { buildDocumentHistoryUrl } from '../DocumentHistory/documentHistoryUtils';
import { DocumentsFlowDocumentsGrid } from '../DocumentsFlowDataGrid/DocumentsFlowDocumentsGrid';
import { buildIncomingDocumentsGridColumns } from '../DocumentsFlowDataGrid/incomingDocumentsGridColumns';
import { useDocumentsFlowBreakpoints } from '../DocumentsFlowDataGrid/useDocumentsFlowBreakpoints';
import { useVisibleDocumentsFlowColumns } from '../DocumentsFlowDataGrid/useVisibleDocumentsFlowColumns';
import { DocumentsFlowDateFilter } from '../DocumentsFlowDateFilter';
import {
  buildIncomingPreviewData,
  copyTextToClipboard,
  type DocumentContextMenuAction,
  DocumentQuickPreviewModal,
  DocumentRowContextMenu,
  DocumentRowHoverPreview,
  PrototypeVariantSwitcher,
  useDocumentsFlowPrototypeVariant,
  useTableRowInteractions,
} from '../DocumentsFlowRowPrototype';
import { DocumentsFlowTextFilter } from '../DocumentsFlowTextFilter';
import {
  type IncomingAdvancedFilterKey,
  useIncomingDocumentsAutoFilter,
} from './useIncomingDocumentsAutoFilter';

type IncomingDocumentsListProps = {
  selectedDocumentId: number | null;
  onSelectDocument: (documentId: number) => void;
  onClearSelection?: () => void;
};

type FilterChip = {
  key: IncomingAdvancedFilterKey;
  label: string;
};

function buildAdvancedFilterChips(filters: IncomingDocumentsFilters): FilterChip[] {
  const chips: FilterChip[] = [];

  if (filters.creator.trim()) {
    chips.push({ key: 'creator', label: `Автор: ${filters.creator.trim()}` });
  }
  if (filters.createdFrom) {
    chips.push({
      key: 'createdFrom',
      label: `Дата от: ${formatDate(filters.createdFrom)}`,
    });
  }
  if (filters.createdTo) {
    chips.push({
      key: 'createdTo',
      label: `Дата до: ${formatDate(filters.createdTo)}`,
    });
  }

  return chips;
}

export function IncomingDocumentsList({
  selectedDocumentId,
  onSelectDocument,
  onClearSelection,
}: IncomingDocumentsListProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirmDialog = useConfirm();

  const { items, pagination, loading, error, page } = useAppSelector(
    (state) => state.documentsFlow.inDocuments,
  );
  const incomingDetailData = useAppSelector(
    (state) => state.documentsFlow.incomingDetail.data,
  );
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);

  const { variant } = useDocumentsFlowPrototypeVariant();
  const [quickPreviewRow, setQuickPreviewRow] = useState<IncomingDocumentListItemDto | null>(null);

  const {
    filters,
    nameDraft,
    setNameDraft,
    creatorDraft,
    setCreatorDraft,
    createdFrom,
    createdTo,
    handleCreatedFromChange,
    handleCreatedToChange,
    handleRefresh,
    handleResetAdvanced,
    clearAdvancedField,
  } = useIncomingDocumentsAutoFilter();

  const [filtersOpen, setFiltersOpen] = useState(false);

  const filterChips = useMemo(() => buildAdvancedFilterChips(filters), [filters]);
  const advancedCount = filterChips.length;

  const isRowInteractive = useCallback(
    (row: IncomingDocumentListItemDto) => row.document != null,
    [],
  );

  const {
    hoveredRow,
    contextMenuRow,
    handleRowPointerEnter,
    handleRowPointerLeave,
    handleHoverCardPointerEnter,
    handleHoverCardPointerLeave,
    handleRowContextMenu,
    closeContextMenu,
    dismissHoverPreview,
  } = useTableRowInteractions<IncomingDocumentListItemDto>({
    data: items,
    isInteractive: isRowInteractive,
    isModalOpen: quickPreviewRow !== null,
  });

  const handlePageChange = useCallback(
    (nextPage: number) => {
      dispatch(setIncomingPage(nextPage));
      void dispatch(fetchIncomingDocuments({ page: nextPage }));
    },
    [dispatch],
  );

  const selectedRowKeys = useMemo(() => {
    if (selectedDocumentId == null) return new Set<string | number>();
    const row = items.find((item) => item.document?.id === selectedDocumentId);
    return row ? new Set([row.recipientId]) : new Set<string | number>();
  }, [items, selectedDocumentId]);

  const disabledKeys = useMemo(
    () => items.filter((item) => item.document?.id == null).map((item) => item.recipientId),
    [items],
  );

  const handleRowSelect = useCallback(
    (key: string | number) => {
      dismissHoverPreview();
      const row = items.find((item) => String(item.recipientId) === String(key));
      const docId = row?.document?.id;
      if (docId == null || !row) return;
      if (variant === 'B') {
        setQuickPreviewRow(row);
        return;
      }
      onSelectDocument(docId);
    },
    [dismissHoverPreview, items, onSelectDocument, variant],
  );

  const breakpoints = useDocumentsFlowBreakpoints();
  const gridColumns = useMemo(
    () => buildIncomingDocumentsGridColumns(variant),
    [variant],
  );
  const columns = useVisibleDocumentsFlowColumns(gridColumns, breakpoints);

  const activeQuickPreviewRow = useMemo(() => {
    if (!quickPreviewRow) return null;
    return (
      items.find((item) => item.recipientId === quickPreviewRow.recipientId) ?? quickPreviewRow
    );
  }, [items, quickPreviewRow]);

  const hoverPreviewData = useMemo(() => {
    if (!hoveredRow) return null;
    const docId = hoveredRow.item.document?.id;
    const matchedDetail =
      docId != null && incomingDetailData?.document.id === docId ? incomingDetailData : null;
    return buildIncomingPreviewData(hoveredRow.item, matchedDetail);
  }, [hoveredRow, incomingDetailData]);

  const quickPreviewData = useMemo(() => {
    if (!activeQuickPreviewRow) return null;
    const docId = activeQuickPreviewRow.document?.id;
    const matchedDetail =
      docId != null && incomingDetailData?.document.id === docId ? incomingDetailData : null;
    return buildIncomingPreviewData(activeQuickPreviewRow, matchedDetail);
  }, [activeQuickPreviewRow, incomingDetailData]);

  const contextMenuActions = useMemo<DocumentContextMenuAction[]>(() => {
    const contextRow = contextMenuRow?.item ?? null;
    const contextDoc = contextRow?.document ?? null;
    if (!contextRow || !contextDoc) return [];

    const docId = contextDoc.id;
    const actions: DocumentContextMenuAction[] = [
      {
        id: 'open-panel',
        label: 'Открыть в правой панели',
        icon: LayoutSideContentRight,
        section: 'primary',
        onSelect: () => onSelectDocument(docId),
      },
      {
        id: 'quick-preview',
        label: 'Быстрый просмотр карточки',
        description: 'Без отметки «Просмотрен»',
        icon: Eye,
        section: 'primary',
        onSelect: () => setQuickPreviewRow(contextRow),
      },
      {
        id: 'open-new-tab',
        label: 'Открыть в новой вкладке',
        icon: ArrowUpRightFromSquare,
        section: 'primary',
        onSelect: () => {
          window.open(`/document-in/${docId}`, '_blank', 'noopener,noreferrer');
        },
      },
    ];

    const matchedDetail =
      incomingDetailData?.document.id === docId ? incomingDetailData : null;
    if (
      matchedDetail?.permissions?.canChangeRecipientStatus &&
      matchedDetail.allowedRecipientStatuses.length > 0
    ) {
      const currentStatus =
        matchedDetail.userRecipient?.status ?? contextRow.recipientStatus ?? null;
      for (const choice of matchedDetail.allowedRecipientStatuses) {
        const isCurrent = choice.value === currentStatus;
        actions.push({
          id: `status-${choice.value}`,
          label: `Статус: ${choice.label}`,
          description: isCurrent ? 'Текущий статус' : undefined,
          icon: Check,
          disabled: isCurrent,
          section: 'domain',
          onSelect: async () => {
            try {
              await dispatch(
                updateIncomingRecipientStatus(docId, { status: choice.value }),
              );
              toast.success('Статус обновлён');
            } catch {
              // apiFetch toast
            }
          },
        });
      }
    }

    if (currentUserId) {
      actions.push({
        id: 'history',
        label: 'История моих статусов',
        icon: ClockArrowRotateLeft,
        section: 'domain',
        onSelect: () => {
          router.push(buildDocumentHistoryUrl('incoming', docId, currentUserId));
        },
      });
    }

    actions.push(
      {
        id: 'copy-link',
        label: 'Копировать ссылку на документ',
        icon: Link,
        section: 'secondary',
        onSelect: () => {
          const url = `${window.location.origin}/document-in/${docId}`;
          void copyTextToClipboard(url, 'Ссылка на документ скопирована');
        },
      },
      {
        id: 'copy-title',
        label: 'Копировать № и название',
        icon: Copy,
        section: 'secondary',
        onSelect: () => {
          void copyTextToClipboard(`#${docId} — ${contextDoc.name}`, 'Номер и название скопированы');
        },
      },
    );

    if (contextRow.role === 'executor') {
      actions.push({
        id: 'leave-executor',
        label: 'Убрать себя из исполнителей',
        icon: PersonXmark,
        variant: 'danger',
        section: 'danger',
        onSelect: async () => {
          const ok = await confirmDialog({
            title: 'Удалить себя из исполнителей?',
            message:
              'Вы перестанете быть исполнителем. Если вы не получатель, документ пропадёт из входящих.',
            confirmLabel: 'Удалить себя',
            danger: true,
          });
          if (!ok) return;

          const detailSnapshot =
            incomingDetailData?.document.id === docId ? incomingDetailData : null;
          const hasOtherIncomingRow = items.some(
            (item) => item.document?.id === docId && item.recipientId !== contextRow.recipientId,
          );

          try {
            await dispatch(leaveDocumentExecutor(docId));
            toast.success('Вы удалены из исполнителей');
            if (docId === selectedDocumentId) {
              const stays = detailSnapshot
                ? detailSnapshot.permissions.canEdit ||
                  detailSnapshot.document.createdBy?.id === currentUserId ||
                  detailSnapshot.recipients.some((row) => row.user?.id === currentUserId)
                : hasOtherIncomingRow;
              if (stays) {
                void dispatch(fetchIncomingDocument(docId));
              } else {
                onClearSelection?.();
              }
            }
          } catch {
            // apiFetch toast
          }
        },
      });
    }

    return actions;
  }, [
    confirmDialog,
    contextMenuRow,
    currentUserId,
    dispatch,
    incomingDetailData,
    items,
    onClearSelection,
    onSelectDocument,
    router,
    selectedDocumentId,
  ]);

  const totalPages = pagination?.total_pages ?? 1;
  const currentPage = pagination?.current_page ?? page;
  const totalItems = pagination?.total_items ?? 0;
  const itemsPerPage = pagination?.items_per_page ?? 10;

  return (
    <div className="flex w-full min-w-0 flex-col p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
        <div
          id="tour-incoming-filters"
          className="flex shrink-0 flex-wrap items-start justify-between gap-3"
        >
          <div className="hidden min-w-0 lg:block">
            <p className="text-muted text-sm">Всего: {totalItems}</p>
          </div>
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:flex-initial">
            <div className="w-full min-w-0 sm:w-64">
              <DocumentsFlowTextFilter
                id="tour-incoming-filter-name"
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
              isPending={loading}
              onPress={advancedCount > 0 ? handleResetAdvanced : handleRefresh}
            >
              <ArrowRotateRight className="size-4" />
            </ButtonIcon>
          </div>
        </div>

        {filtersOpen || advancedCount > 0 ? (
          <div className="flex shrink-0 flex-col gap-3">
            {filtersOpen ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <div className="flex flex-col gap-1.5">
                  <Label>Автор</Label>
                  <DocumentsFlowTextFilter
                    aria-label="Поиск по автору"
                    placeholder="Автор (ФИО)"
                    value={creatorDraft}
                    onChange={setCreatorDraft}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Дата от</Label>
                  <DocumentsFlowDateFilter
                    aria-label="Дата создания с"
                    value={createdFrom}
                    onChange={handleCreatedFromChange}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Дата до</Label>
                  <DocumentsFlowDateFilter
                    aria-label="Дата создания по"
                    value={createdTo}
                    onChange={handleCreatedToChange}
                  />
                </div>
              </div>
            ) : null}

            {advancedCount > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                {filterChips.map((chip) => (
                  <Chip
                    key={chip.key}
                    className="max-w-full pe-1"
                    color="accent"
                    size="sm"
                    variant="soft"
                  >
                    <Chip.Label className="truncate">{chip.label}</Chip.Label>
                    <ButtonIcon
                      label={`Убрать фильтр: ${chip.label}`}
                      className="text-inherit max-h-4 max-w-4 min-h-4 min-w-4 shrink-0 hover:bg-transparent"
                      size="sm"
                      variant="ghost"
                      onPress={() => clearAdvancedField(chip.key)}
                    >
                      <Xmark className="size-3" />
                    </ButtonIcon>
                  </Chip>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <div
          id="tour-incoming-table"
          className="w-full min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto"
        >
          {loading ? (
            <div className="flex h-full min-h-48 items-center justify-center">
              <Spinner color="accent" size="lg" />
            </div>
          ) : null}

          {error ? <p className="text-danger text-sm">{error}</p> : null}

          {!loading && items.length === 0 ? (
            <EmptyState>
              <EmptyState.Header>
                <EmptyState.Media variant="icon">
                  <File className="size-6" />
                </EmptyState.Media>
                <EmptyState.Title>Входящих документов нет</EmptyState.Title>
                <EmptyState.Description>
                  Опубликованные документы, где вы указаны получателем, появятся в этом списке.
                </EmptyState.Description>
              </EmptyState.Header>
            </EmptyState>
          ) : null}

          {!loading && items.length > 0 ? (
            <DocumentsFlowDocumentsGrid
              ariaLabel="Входящие документы"
              columns={columns}
              data={items}
              disabledKeys={disabledKeys}
              getRowId={(row) => row.recipientId}
              isRowInteractive={isRowInteractive}
              selectedRowKeys={selectedRowKeys}
              onRowContextMenu={handleRowContextMenu}
              onRowPointerEnter={handleRowPointerEnter}
              onRowPointerLeave={handleRowPointerLeave}
              onRowSelect={handleRowSelect}
            />
          ) : null}
        </div>

        {!loading && items.length > 0 ? (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems}
            itemsPerPage={itemsPerPage}
            isLoading={loading}
            onPageChange={handlePageChange}
          />
        ) : null}
      </Widget>

      <DocumentRowHoverPreview
        anchorRect={hoveredRow?.anchorRect ?? null}
        data={hoverPreviewData}
        pointer={hoveredRow?.pointer ?? null}
        variant={variant}
        onCopyId={() => {
          const doc = hoveredRow?.item.document;
          if (!doc) return;
          void copyTextToClipboard(`#${doc.id} — ${doc.name}`, 'Номер и название скопированы');
        }}
        onOpenPanel={() => {
          const docId = hoveredRow?.item.document?.id;
          dismissHoverPreview();
          if (docId != null) onSelectDocument(docId);
        }}
        onOpenQuickPreview={() => {
          if (!hoveredRow) return;
          const row = hoveredRow.item;
          dismissHoverPreview();
          setQuickPreviewRow(row);
        }}
        onPointerEnter={handleHoverCardPointerEnter}
        onPointerLeave={handleHoverCardPointerLeave}
      />

      <DocumentRowContextMenu
        actions={contextMenuActions}
        isOpen={contextMenuRow !== null}
        position={contextMenuRow?.position ?? null}
        title={
          contextMenuRow?.item.document
            ? `#${contextMenuRow.item.document.id} ${contextMenuRow.item.document.name}`
            : undefined
        }
        onClose={closeContextMenu}
      />

      <DocumentQuickPreviewModal
        data={quickPreviewData}
        isOpen={activeQuickPreviewRow !== null}
        onCopyTitle={
          activeQuickPreviewRow?.document
            ? () => {
              const doc = activeQuickPreviewRow.document!;
              void copyTextToClipboard(
                `#${doc.id} — ${doc.name}`,
                'Номер и название скопированы',
              );
            }
            : undefined
        }
        onOpenChange={(open) => {
          if (!open) setQuickPreviewRow(null);
        }}
        onOpenPanel={
          activeQuickPreviewRow?.document
            ? () => onSelectDocument(activeQuickPreviewRow.document!.id)
            : undefined
        }
      />

      <PrototypeVariantSwitcher />
    </div>
  );
}
