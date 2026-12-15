'use client';

import {
  ArrowRotateRight,
  ArrowUpRightFromSquare,
  Copy,
  Eye,
  File,
  LayoutSideContentRight,
  Link,
  PaperPlane,
  Pencil,
  TrashBin,
} from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { ContextMenu, type ContextMenuAction } from '@/components/ContextMenu';
import { useConfirm, usePrompt } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { toast } from '@/components/Toast';
import { copyTextToClipboard } from '@/lib/clipboard';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  resetOutgoingQuickPreview,
  setOutgoingPage,
} from '@/redux/documentsFlow/documentsFlowSlice';
import {
  deleteOutgoingDocument,
  fetchOutgoingDocument,
  fetchOutgoingDocumentSnapshot,
  fetchOutgoingDocuments,
  fetchOutgoingQuickPreview,
  publishOutgoingDocument,
  updateOutgoingDocument,
} from '@/redux/documentsFlow/documentsFlowThunk';
import type { DocumentListItemDto } from '@/types/features/documentsFlow';

import { DocumentsFlowDocumentsGrid } from '../DocumentsFlowDataGrid/DocumentsFlowDocumentsGrid';
import { OUTGOING_DOCUMENTS_GRID_COLUMNS } from '../DocumentsFlowDataGrid/outgoingDocumentsGridColumns';
import { useDocumentsFlowBreakpoints } from '../DocumentsFlowDataGrid/useDocumentsFlowBreakpoints';
import { useVisibleDocumentsFlowColumns } from '../DocumentsFlowDataGrid/useVisibleDocumentsFlowColumns';
import {
  buildOutgoingPreviewData,
  DocumentQuickPreviewModal,
  DocumentRowHoverPreview,
  useTableRowInteractions,
} from '../DocumentsFlowRow';
import { DocumentsFlowTextFilter } from '../DocumentsFlowTextFilter';
import { useOutgoingDocumentsAutoFilter } from './useOutgoingDocumentsAutoFilter';

type OutgoingDocumentsListProps = {
  selectedDocumentId: number | null;
  onSelectDocument: (documentId: number) => void;
  onClearSelection?: () => void;
};

export function OutgoingDocumentsList({
  selectedDocumentId,
  onSelectDocument,
  onClearSelection,
}: OutgoingDocumentsListProps) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();

  const { items, pagination, loading, error, page } = useAppSelector(
    (state) => state.documentsFlow.outDocuments,
  );
  const outgoingDetailData = useAppSelector(
    (state) => state.documentsFlow.outgoingDetail.data,
  );
  const outgoingQuickPreview = useAppSelector(
    (state) => state.documentsFlow.outgoingQuickPreview,
  );
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);
  const isAdmin = useAppSelector(
    (state) => state.auth.user?.roles.includes('ROLE_ADMIN') ?? false,
  );

  const [quickPreviewRow, setQuickPreviewRow] = useState<DocumentListItemDto | null>(null);

  const { nameDraft, setNameDraft, handleRefresh } = useOutgoingDocumentsAutoFilter();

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
  } = useTableRowInteractions<DocumentListItemDto>({
    data: items,
    isModalOpen: quickPreviewRow !== null,
  });

  const handlePageChange = useCallback(
    (nextPage: number) => {
      dispatch(setOutgoingPage(nextPage));
      void dispatch(fetchOutgoingDocuments({ page: nextPage }));
    },
    [dispatch],
  );

  const selectedRowKeys = useMemo(() => {
    if (selectedDocumentId == null) return new Set<string | number>();
    return new Set([selectedDocumentId]);
  }, [selectedDocumentId]);

  const handleRowSelect = useCallback(
    (key: string | number) => {
      dismissHoverPreview();
      const docId = Number(key);
      if (!Number.isFinite(docId)) return;
      onSelectDocument(docId);
    },
    [dismissHoverPreview, onSelectDocument],
  );

  const breakpoints = useDocumentsFlowBreakpoints();
  const columns = useVisibleDocumentsFlowColumns(OUTGOING_DOCUMENTS_GRID_COLUMNS, breakpoints);

  const activeQuickPreviewRow = useMemo(() => {
    if (!quickPreviewRow) return null;
    return items.find((item) => item.id === quickPreviewRow.id) ?? quickPreviewRow;
  }, [items, quickPreviewRow]);

  const activePreviewId = activeQuickPreviewRow?.id ?? null;

  useEffect(() => {
    if (activePreviewId == null) {
      dispatch(resetOutgoingQuickPreview());
      return;
    }
    if (outgoingDetailData?.document.id === activePreviewId) {
      return;
    }

    const controller = new AbortController();
    void dispatch(fetchOutgoingQuickPreview(activePreviewId, controller.signal));

    return () => {
      controller.abort();
      dispatch(resetOutgoingQuickPreview());
    };
  }, [activePreviewId, dispatch, outgoingDetailData?.document.id]);

  const hoverPreviewData = useMemo(() => {
    if (!hoveredRow) return null;
    return buildOutgoingPreviewData(hoveredRow.item, null, false, 'hover');
  }, [hoveredRow]);

  const quickPreviewData = useMemo(() => {
    if (!activeQuickPreviewRow) return null;
    const detail =
      outgoingDetailData?.document.id === activeQuickPreviewRow.id
        ? outgoingDetailData
        : outgoingQuickPreview.data?.document.id === activeQuickPreviewRow.id
          ? outgoingQuickPreview.data
          : null;
    return buildOutgoingPreviewData(
      activeQuickPreviewRow,
      detail,
      outgoingQuickPreview.loading && detail === null,
    );
  }, [
    activeQuickPreviewRow,
    outgoingDetailData,
    outgoingQuickPreview.data,
    outgoingQuickPreview.loading,
  ]);

  const contextMenuActions = useMemo<ContextMenuAction[]>(() => {
    const row = contextMenuRow?.item ?? null;
    if (!row) return [];

    const isOwnerOrAdmin = row.createdBy?.id === currentUserId || isAdmin;
    const actions: ContextMenuAction[] = [
      {
        id: 'open-panel',
        label: 'Открыть в правой панели',
        icon: LayoutSideContentRight,
        section: 'primary',
        onSelect: () => onSelectDocument(row.id),
      },
      {
        id: 'quick-preview',
        label: 'Быстрый просмотр карточки',
        icon: Eye,
        section: 'primary',
        onSelect: () => setQuickPreviewRow(row),
      },
      {
        id: 'open-new-tab',
        label: 'Открыть в новой вкладке',
        icon: ArrowUpRightFromSquare,
        section: 'primary',
        onSelect: () => {
          window.open(`/document-out/${row.id}`, '_blank', 'noopener,noreferrer');
        },
      },
    ];

    if (!row.isPublished && isOwnerOrAdmin) {
      actions.push({
        id: 'publish-document',
        label: 'Отправить документ',
        icon: PaperPlane,
        section: 'domain',
        onSelect: async () => {
          let detail =
            outgoingDetailData?.document.id === row.id ? outgoingDetailData : null;
          if (!detail) {
            try {
              detail = await dispatch(fetchOutgoingDocumentSnapshot(row.id));
            } catch {
              // apiFetch показал ошибку сети/сервера — не путаем с отсутствием получателей
              return;
            }
          }
          const doc = detail.document;
          const participantsCount = detail.executors.length + detail.recipients.length;
          const organizationId = doc.organization?.id ?? 0;

          if (participantsCount === 0 || doc.name.trim() === '' || organizationId <= 0) {
            onSelectDocument(row.id);
            toast.info(
              participantsCount === 0
                ? 'Добавьте хотя бы одного получателя или исполнителя в правой панели перед отправкой'
                : 'Укажите название и организацию отправителя в правой панели перед отправкой',
            );
            return;
          }

          const ok = await confirmDialog({
            title: `Отправить документ «${doc.name}»?`,
            message: `Документ будет опубликован и станет доступен участникам (${participantsCount}).`,
            confirmLabel: 'Отправить',
          });
          if (!ok) return;
          try {
            if (doc.status === 'DRAFT') {
              await dispatch(
                updateOutgoingDocument(row.id, {
                  name: doc.name,
                  organizationId,
                  status: 'NEW',
                  isPublished: true,
                }),
              );
            } else {
              await dispatch(publishOutgoingDocument(row.id));
            }
            if (row.id === selectedDocumentId) {
              void dispatch(fetchOutgoingDocument(row.id));
            }
            toast.success('Документ отправлен');
          } catch {
            // apiFetch toast
          }
        },
      });
    }

    if (isOwnerOrAdmin) {
      actions.push({
        id: 'rename-document',
        label: 'Переименовать',
        icon: Pencil,
        section: 'domain',
        onSelect: async () => {
          const next = await promptDialog({
            title: 'Переименовать документ',
            label: 'Название',
            defaultValue: row.name,
            required: true,
            confirmLabel: 'Сохранить',
          });
          const nextName = next?.trim();
          if (!nextName || nextName === row.name) return;
          try {
            await dispatch(updateOutgoingDocument(row.id, { name: nextName }));
            toast.success('Документ переименован');
          } catch {
            // apiFetch toast
          }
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
          const url = `${window.location.origin}/document-out/${row.id}`;
          void copyTextToClipboard(url, 'Ссылка на документ скопирована');
        },
      },
      {
        id: 'copy-title',
        label: 'Копировать № и название',
        icon: Copy,
        section: 'secondary',
        onSelect: () => {
          void copyTextToClipboard(`#${row.id} — ${row.name}`, 'Номер и название скопированы');
        },
      },
    );

    if (isOwnerOrAdmin) {
      actions.push({
        id: 'delete-document',
        label: 'Удалить документ',
        icon: TrashBin,
        variant: 'danger',
        section: 'danger',
        onSelect: async () => {
          const ok = await confirmDialog({
            title: `Удалить документ «${row.name}»?`,
            message:
              'Документ пропадёт из списков у вас и у участников. Восстановить его в интерфейсе нельзя.',
            confirmLabel: 'Удалить документ',
            danger: true,
          });
          if (!ok) return;
          try {
            await dispatch(deleteOutgoingDocument(row.id));
            toast.success('Документ удалён');
            if (row.id === selectedDocumentId) {
              onClearSelection?.();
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
    isAdmin,
    onClearSelection,
    onSelectDocument,
    outgoingDetailData,
    promptDialog,
    selectedDocumentId,
  ]);

  const totalPages = pagination?.total_pages ?? 1;
  const currentPage = pagination?.current_page ?? page;
  const totalItems = pagination?.total_items ?? 0;
  const itemsPerPage = pagination?.items_per_page ?? 10;

  return (
    <div className="flex w-full min-w-0 flex-col p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
        <div className="flex shrink-0 items-center gap-2">
          <div id="tour-outgoing-filters" className="min-w-0 flex-1">
            <DocumentsFlowTextFilter
              id="tour-outgoing-filter-name"
              aria-label="Поиск по названию"
              placeholder="Название"
              value={nameDraft}
              onChange={setNameDraft}
            />
          </div>
          <ButtonIcon
            label="Обновить список"
            size="md"
            variant="secondary"
            isPending={loading}
            onPress={handleRefresh}
          >
            <ArrowRotateRight className="size-4" />
          </ButtonIcon>
        </div>

        <div
          id="tour-outgoing-table"
          className="flex w-full min-w-0 flex-col lg:min-h-0 lg:flex-1 lg:overflow-y-auto"
        >
          {loading ? (
            <div className="flex min-h-48 flex-1 items-center justify-center">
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
                <EmptyState.Title>Исходящих документов нет</EmptyState.Title>
                <EmptyState.Description>
                  Документы, которые вы создали, появятся в этом списке.
                </EmptyState.Description>
              </EmptyState.Header>
            </EmptyState>
          ) : null}

          {!loading && items.length > 0 ? (
            <DocumentsFlowDocumentsGrid
              ariaLabel="Исходящие документы"
              columns={columns}
              data={items}
              getRowId={(row) => row.id}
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
        onPointerEnter={handleHoverCardPointerEnter}
        onPointerLeave={handleHoverCardPointerLeave}
      />

      <ContextMenu
        actions={contextMenuActions}
        isOpen={contextMenuRow !== null}
        position={contextMenuRow?.position ?? null}
        title={
          contextMenuRow ? `#${contextMenuRow.item.id} ${contextMenuRow.item.name}` : undefined
        }
        onClose={closeContextMenu}
      />

      <DocumentQuickPreviewModal
        data={quickPreviewData}
        isOpen={activeQuickPreviewRow !== null}
        onCopyTitle={
          activeQuickPreviewRow
            ? () => {
              void copyTextToClipboard(
                `#${activeQuickPreviewRow.id} — ${activeQuickPreviewRow.name}`,
                'Номер и название скопированы',
              );
            }
            : undefined
        }
        onOpenChange={(open) => {
          if (!open) setQuickPreviewRow(null);
        }}
        onOpenPanel={
          activeQuickPreviewRow
            ? () => onSelectDocument(activeQuickPreviewRow.id)
            : undefined
        }
      />
    </div>
  );
}
