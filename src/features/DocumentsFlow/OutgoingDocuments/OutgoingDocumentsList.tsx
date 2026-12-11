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
import { useConfirm, usePrompt } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setOutgoingPage } from '@/redux/documentsFlow/documentsFlowSlice';
import {
  deleteOutgoingDocument,
  fetchOutgoingDocuments,
  publishOutgoingDocument,
  updateOutgoingDocument,
} from '@/redux/documentsFlow/documentsFlowThunk';
import type {
  DocumentListItemDto,
  OutgoingDocumentDetailResponse,
} from '@/types/features/documentsFlow';

import { DocumentsFlowDocumentsGrid } from '../DocumentsFlowDataGrid/DocumentsFlowDocumentsGrid';
import { buildOutgoingDocumentsGridColumns } from '../DocumentsFlowDataGrid/outgoingDocumentsGridColumns';
import { useDocumentsFlowBreakpoints } from '../DocumentsFlowDataGrid/useDocumentsFlowBreakpoints';
import { useVisibleDocumentsFlowColumns } from '../DocumentsFlowDataGrid/useVisibleDocumentsFlowColumns';
import {
  buildOutgoingPreviewData,
  copyTextToClipboard,
  type DocumentContextMenuAction,
  DocumentQuickPreviewModal,
  DocumentRowContextMenu,
  DocumentRowHoverPreview,
  fetchOutgoingPreviewSummary,
  getCachedOutgoingPreview,
  invalidateDocumentPreviewCache,
  PrototypeVariantSwitcher,
  useDocumentsFlowPrototypeVariant,
  useTableRowInteractions,
} from '../DocumentsFlowRowPrototype';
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
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);
  const isAdmin = useAppSelector(
    (state) => state.auth.user?.roles.includes('ROLE_ADMIN') ?? false,
  );
  const accessToken = useAppSelector((state) => state.auth.accessToken);

  const { variant } = useDocumentsFlowPrototypeVariant();
  const [quickPreviewRow, setQuickPreviewRow] = useState<DocumentListItemDto | null>(null);
  const [cachedDetails, setCachedDetails] = useState<
    Record<number, OutgoingDocumentDetailResponse>
  >({});
  const [loadingPreviewId, setLoadingPreviewId] = useState<number | null>(null);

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
      if (variant === 'B') {
        const row = items.find((item) => item.id === docId);
        if (row) setQuickPreviewRow(row);
        return;
      }
      onSelectDocument(docId);
    },
    [dismissHoverPreview, items, onSelectDocument, variant],
  );

  const breakpoints = useDocumentsFlowBreakpoints();
  const gridColumns = useMemo(
    () => buildOutgoingDocumentsGridColumns(variant),
    [variant],
  );
  const columns = useVisibleDocumentsFlowColumns(gridColumns, breakpoints);

  const activeQuickPreviewRow = useMemo(() => {
    if (!quickPreviewRow) return null;
    return items.find((item) => item.id === quickPreviewRow.id) ?? quickPreviewRow;
  }, [items, quickPreviewRow]);

  const activePreviewId = activeQuickPreviewRow?.id ?? hoveredRow?.item.id ?? null;

  useEffect(() => {
    if (activePreviewId == null) {
      setLoadingPreviewId(null);
      return;
    }
    if (outgoingDetailData?.document.id === activePreviewId) {
      setLoadingPreviewId(null);
      return;
    }
    const existing = getCachedOutgoingPreview(activePreviewId);
    if (existing) {
      setCachedDetails((prev) =>
        prev[activePreviewId] === existing ? prev : { ...prev, [activePreviewId]: existing },
      );
      setLoadingPreviewId(null);
      return;
    }

    const controller = new AbortController();
    setLoadingPreviewId(activePreviewId);
    void fetchOutgoingPreviewSummary(activePreviewId, accessToken, controller.signal)
      .then((detail) => {
        if (controller.signal.aborted) return;
        if (detail) {
          setCachedDetails((prev) => ({ ...prev, [activePreviewId]: detail }));
        }
        setLoadingPreviewId((prev) => (prev === activePreviewId ? null : prev));
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setLoadingPreviewId((prev) => (prev === activePreviewId ? null : prev));
      });

    return () => {
      controller.abort();
    };
  }, [accessToken, activePreviewId, outgoingDetailData?.document.id]);

  const resolveOutgoingDetail = useCallback(
    (id: number): OutgoingDocumentDetailResponse | null => {
      if (outgoingDetailData?.document.id === id) return outgoingDetailData;
      return cachedDetails[id] ?? getCachedOutgoingPreview(id);
    },
    [cachedDetails, outgoingDetailData],
  );

  const invalidateOutgoingCache = useCallback((id: number) => {
    invalidateDocumentPreviewCache('outgoing', id);
    setCachedDetails((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const hoverPreviewData = useMemo(() => {
    if (!hoveredRow) return null;
    const row = hoveredRow.item;
    const detail = resolveOutgoingDetail(row.id);
    return buildOutgoingPreviewData(
      row,
      detail,
      loadingPreviewId === row.id && detail === null,
    );
  }, [hoveredRow, loadingPreviewId, resolveOutgoingDetail]);

  const quickPreviewData = useMemo(() => {
    if (!activeQuickPreviewRow) return null;
    const detail = resolveOutgoingDetail(activeQuickPreviewRow.id);
    return buildOutgoingPreviewData(
      activeQuickPreviewRow,
      detail,
      loadingPreviewId === activeQuickPreviewRow.id && detail === null,
    );
  }, [activeQuickPreviewRow, loadingPreviewId, resolveOutgoingDetail]);

  const contextMenuActions = useMemo<DocumentContextMenuAction[]>(() => {
    const row = contextMenuRow?.item ?? null;
    if (!row) return [];

    const isOwnerOrAdmin = row.createdBy?.id === currentUserId || isAdmin;
    const actions: DocumentContextMenuAction[] = [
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
          let detail = resolveOutgoingDetail(row.id);
          if (!detail) {
            detail = await fetchOutgoingPreviewSummary(row.id, accessToken);
            if (detail) {
              setCachedDetails((prev) => ({ ...prev, [row.id]: detail! }));
            }
          }
          const participantsCount =
            (detail?.executors.length ?? 0) + (detail?.recipients.length ?? 0);

          if (row.status !== 'DRAFT' && participantsCount > 0) {
            const ok = await confirmDialog({
              title: `Отправить документ «${row.name}»?`,
              message: `Документ будет опубликован и станет доступен участникам (${participantsCount}).`,
              confirmLabel: 'Отправить',
            });
            if (!ok) return;
            try {
              await dispatch(publishOutgoingDocument(row.id));
              invalidateOutgoingCache(row.id);
              toast.success('Документ отправлен');
            } catch {
              // apiFetch toast
            }
            return;
          }

          onSelectDocument(row.id);
          toast.info(
            row.status === 'DRAFT'
              ? 'Проверьте реквизиты и получателей черновика в правой панели перед отправкой'
              : 'Добавьте хотя бы одного получателя или исполнителя в правой панели перед отправкой',
          );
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
            invalidateOutgoingCache(row.id);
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
            invalidateOutgoingCache(row.id);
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
    accessToken,
    confirmDialog,
    contextMenuRow,
    currentUserId,
    dispatch,
    invalidateOutgoingCache,
    isAdmin,
    onClearSelection,
    onSelectDocument,
    promptDialog,
    resolveOutgoingDetail,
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
        variant={variant}
        onCopyId={() => {
          if (!hoveredRow) return;
          const row = hoveredRow.item;
          void copyTextToClipboard(`#${row.id} — ${row.name}`, 'Номер и название скопированы');
        }}
        onOpenPanel={() => {
          const docId = hoveredRow?.item.id;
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

      <PrototypeVariantSwitcher />
    </div>
  );
}
