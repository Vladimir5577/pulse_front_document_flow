'use client';

import {
  Archive,
  ArrowRotateRight,
  ArrowUpRightFromSquare,
  Copy,
  Eye,
  FileText,
  Funnel,
  LayoutSideContent,
  Link,
  PaperPlane,
  Plus,
  TrashBin,
  Xmark,
} from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Chip, ListBox, Select, Spinner, Switch } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { toast } from '@/components/Toast';
import { useDocumentsFlowBreakpoints } from '@/features/DocumentsFlow/DocumentsFlowDataGrid/useDocumentsFlowBreakpoints';
import { useVisibleDocumentsFlowColumns } from '@/features/DocumentsFlow/DocumentsFlowDataGrid/useVisibleDocumentsFlowColumns';
import {
  buildAckAdminPreviewData,
  copyTextToClipboard,
  DocumentQuickPreviewModal,
  DocumentRowContextMenu,
  DocumentRowHoverPreview,
  fetchAckPreviewSummary,
  getCachedAckPreview,
  invalidateDocumentPreviewCache,
  PrototypeVariantSwitcher,
  useDocumentsFlowPrototypeVariant,
  useTableRowInteractions,
  type DocumentContextMenuAction,
} from '@/features/DocumentsFlow/DocumentsFlowRowPrototype';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { InventorySheet } from '@/features/Inventory/components/InventorySheet';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  archiveAckDocument,
  createAckDocument,
  deleteAckDocument,
  fetchAckAdminDocuments,
  fetchAckAdminReport,
  fetchAckCategories,
  publishAckDocument,
  uploadAckDocumentFile,
} from '@/redux/acknowledgment/acknowledgmentThunk';
import type { AckAssignee, AckAudience, AckDocument } from '@/types/features/acknowledgment';

import { buildAckAdminGridColumns } from './acknowledgmentAdminGridColumns';
import { AcknowledgmentGroupedDocumentsGrid } from './AcknowledgmentGroupedDocumentsGrid';
import { AcknowledgmentDocumentForm, buildAckDocumentPayload } from './AcknowledgmentDocumentForm';
import { AcknowledgmentNav } from './AcknowledgmentNav';
import { ACK_ADMIN_PAGE_SIZE } from './constants';
import { ackLifecycle } from './utils';

type AcknowledgmentAdminListProps = {
  selectedDocumentId: number | null;
  onSelectDocument: (documentId: number) => void;
  onClearSelection?: () => void;
};

export function AcknowledgmentAdminList({
  selectedDocumentId,
  onSelectDocument,
  onClearSelection,
}: AcknowledgmentAdminListProps) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const {
    adminItems,
    adminTotal,
    adminPage,
    adminLoading,
    adminError,
    adminDocument: storeDocument,
    categories,
    actionLoading,
  } = useAppSelector((state) => state.acknowledgment);
  const accessToken = useAppSelector((state) => state.auth.accessToken);

  const [nameDraft, setNameDraft] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [formCategoryId, setFormCategoryId] = useState<number | null>(null);
  const [audience, setAudience] = useState<AckAudience>('ALL');
  const [deadline, setDeadline] = useState('');
  const [assignees, setAssignees] = useState<AckAssignee[]>([]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [creating, setCreating] = useState(false);

  const [quickPreviewDoc, setQuickPreviewDoc] = useState<AckDocument | null>(null);
  const [previewDetails, setPreviewDetails] = useState<Record<number, AckDocument>>({});
  const [loadingPreviewId, setLoadingPreviewId] = useState<number | null>(null);

  const { variant } = useDocumentsFlowPrototypeVariant();

  useEffect(() => {
    void dispatch(fetchAckCategories());
  }, [dispatch]);

  useEffect(() => {
    void dispatch(fetchAckAdminDocuments({ page: 1, categoryId, includeArchived }));
  }, [categoryId, dispatch, includeArchived]);

  const visibleItems = useMemo(() => {
    const query = nameDraft.trim().toLowerCase();
    if (!query) return adminItems;
    return adminItems.filter((item) => item.title.toLowerCase().includes(query));
  }, [adminItems, nameDraft]);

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
  } = useTableRowInteractions<AckDocument>({
    data: visibleItems,
    isModalOpen: quickPreviewDoc !== null || createOpen,
  });

  const activePreviewDocId = quickPreviewDoc?.id ?? hoveredRow?.item.id ?? null;

  useEffect(() => {
    if (activePreviewDocId == null) {
      setLoadingPreviewId(null);
      return;
    }
    if (storeDocument?.id === activePreviewDocId || getCachedAckPreview(activePreviewDocId)) {
      setLoadingPreviewId(null);
      return;
    }

    const controller = new AbortController();
    setLoadingPreviewId(activePreviewDocId);

    void fetchAckPreviewSummary(activePreviewDocId, accessToken, controller.signal)
      .then((detail) => {
        if (controller.signal.aborted) return;
        if (detail) {
          setPreviewDetails((prev) => ({ ...prev, [activePreviewDocId]: detail }));
        }
      })
      .catch(() => {
        // Ошибка игнорируется: используется fallback из строки списка
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingPreviewId((prev) => (prev === activePreviewDocId ? null : prev));
        }
      });

    return () => {
      controller.abort();
    };
  }, [accessToken, activePreviewDocId, storeDocument?.id]);

  const resolveDetail = useCallback(
    (docId: number): AckDocument | null => {
      if (storeDocument?.id === docId) return storeDocument;
      return getCachedAckPreview(docId) ?? previewDetails[docId] ?? null;
    },
    [previewDetails, storeDocument],
  );

  const clearCachedPreviewDetail = useCallback((docId: number) => {
    invalidateDocumentPreviewCache('ack', docId);
    setPreviewDetails((prev) => {
      if (!(docId in prev)) return prev;
      const next = { ...prev };
      delete next[docId];
      return next;
    });
  }, []);

  const hoverPreviewData = useMemo(() => {
    if (!hoveredRow) return null;
    const doc = hoveredRow.item;
    return buildAckAdminPreviewData(doc, resolveDetail(doc.id), loadingPreviewId === doc.id);
  }, [hoveredRow, loadingPreviewId, resolveDetail]);

  const quickPreviewData = useMemo(() => {
    if (!quickPreviewDoc) return null;
    const latestRow = visibleItems.find((item) => item.id === quickPreviewDoc.id) ?? quickPreviewDoc;
    return buildAckAdminPreviewData(
      latestRow,
      resolveDetail(latestRow.id),
      loadingPreviewId === latestRow.id,
    );
  }, [loadingPreviewId, quickPreviewDoc, resolveDetail, visibleItems]);

  const handleSelectRow = useCallback(
    (documentId: number) => {
      dismissHoverPreview();
      if (variant === 'B') {
        const target = visibleItems.find((item) => item.id === documentId);
        if (target) {
          setQuickPreviewDoc(target);
          return;
        }
      }
      onSelectDocument(documentId);
    },
    [dismissHoverPreview, onSelectDocument, variant, visibleItems],
  );

  const contextMenuActions = useMemo<DocumentContextMenuAction[]>(() => {
    if (!contextMenuRow) return [];
    const doc = contextMenuRow.item;
    const life = ackLifecycle(doc);
    const cachedDetail = resolveDetail(doc.id);
    const knownFilesCount = Math.max(
      doc.filesCount ?? 0,
      doc.files?.length ?? 0,
      cachedDetail?.filesCount ?? 0,
      cachedDetail?.files?.length ?? 0,
    );

    const actions: DocumentContextMenuAction[] = [
      {
        id: 'open-panel',
        label: 'Открыть в правой панели',
        icon: LayoutSideContent,
        section: 'primary',
        onSelect: () => onSelectDocument(doc.id),
      },
      {
        id: 'quick-preview',
        label: 'Быстрый просмотр карточки',
        icon: Eye,
        section: 'primary',
        onSelect: () => setQuickPreviewDoc(doc),
      },
      {
        id: 'open-tab',
        label: 'Открыть в новой вкладке',
        icon: ArrowUpRightFromSquare,
        section: 'primary',
        onSelect: () => {
          window.open(`/acknowledgment/admin/${doc.id}`, '_blank', 'noopener,noreferrer');
        },
      },
    ];

    if (life.key === 'draft') {
      actions.push({
        id: 'publish-draft',
        label: 'Опубликовать',
        icon: PaperPlane,
        section: 'domain',
        disabled: actionLoading,
        onSelect: async () => {
          let filesCount = knownFilesCount;
          if (filesCount === 0 && !cachedDetail) {
            const fetched = await fetchAckPreviewSummary(doc.id, accessToken).catch(() => null);
            if (fetched) {
              setPreviewDetails((prev) => ({ ...prev, [doc.id]: fetched }));
              filesCount = Math.max(fetched.filesCount ?? 0, fetched.files?.length ?? 0);
            }
          }
          if (filesCount === 0) {
            toast.error('Нужен файл', {
              description: 'Ознакомление без документа публиковать нельзя. Приложите файл в карточке.',
            });
            onSelectDocument(doc.id);
            return;
          }

          const ok = await confirmDialog({
            title: 'Опубликовать документ?',
            message:
              'Он появится у сотрудников, счётчик неотмеченных вырастет. Файлы и аудиторию после этого не сменить.',
            confirmLabel: 'Опубликовать',
          });
          if (!ok) return;
          try {
            await dispatch(publishAckDocument(doc.id));
            clearCachedPreviewDetail(doc.id);
            if (doc.id === selectedDocumentId) {
              void dispatch(fetchAckAdminReport(doc.id, { page: 1 }));
            }
            toast.success('Документ опубликован');
          } catch {
            // apiFetch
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
          const url =
            typeof window !== 'undefined'
              ? `${window.location.origin}/acknowledgment/admin/${doc.id}`
              : `/acknowledgment/admin/${doc.id}`;
          void copyTextToClipboard(url, 'Ссылка на документ скопирована');
        },
      },
      {
        id: 'copy-title',
        label: 'Копировать № и название',
        icon: Copy,
        section: 'secondary',
        onSelect: () => {
          void copyTextToClipboard(`#${doc.id} — ${doc.title}`, 'Номер и название скопированы');
        },
      },
    );

    if (life.key === 'draft') {
      actions.push({
        id: 'delete-draft',
        label: 'Удалить черновик',
        icon: TrashBin,
        variant: 'danger',
        section: 'danger',
        disabled: actionLoading,
        onSelect: async () => {
          const ok = await confirmDialog({
            title: 'Удалить черновик?',
            message: `«${doc.title}» будет удалён. Опубликованный документ удалить нельзя — только архив.`,
            confirmLabel: 'Удалить',
            danger: true,
          });
          if (!ok) return;
          try {
            await dispatch(deleteAckDocument(doc.id));
            clearCachedPreviewDetail(doc.id);
            if (doc.id === selectedDocumentId) {
              onClearSelection?.();
            }
            toast.success('Черновик удалён');
          } catch {
            // apiFetch
          }
        },
      });
    } else if (life.key === 'published') {
      actions.push({
        id: 'archive-document',
        label: 'Отправить в архив',
        icon: Archive,
        variant: 'danger',
        section: 'danger',
        disabled: actionLoading,
        onSelect: async () => {
          const ok = await confirmDialog({
            title: 'Отправить в архив?',
            message: 'Документ утратит силу: пропадёт из списков сотрудников. Разархивирования нет.',
            confirmLabel: 'В архив',
            danger: true,
          });
          if (!ok) return;
          try {
            await dispatch(archiveAckDocument(doc.id));
            clearCachedPreviewDetail(doc.id);
            toast.success('Документ в архиве');
          } catch {
            // apiFetch
          }
        },
      });
    }

    return actions;
  }, [
    accessToken,
    actionLoading,
    clearCachedPreviewDetail,
    confirmDialog,
    contextMenuRow,
    dispatch,
    onClearSelection,
    onSelectDocument,
    resolveDetail,
    selectedDocumentId,
  ]);

  const handleRefresh = () => {
    void dispatch(fetchAckAdminDocuments({ page: adminPage, categoryId, includeArchived }));
  };

  const handleResetFilters = () => {
    setNameDraft('');
    setCategoryId(null);
    setIncludeArchived(false);
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setFormCategoryId(categories[0]?.id ?? null);
    setAudience('ALL');
    setDeadline('');
    setAssignees([]);
    setPendingFiles([]);
  };

  const handleCreate = async () => {
    const payload = buildAckDocumentPayload({
      title,
      description,
      categoryId: formCategoryId,
      audience,
      deadline,
      assignees,
    });
    if (!payload) return;
    if (audience === 'SELECTED' && assignees.length === 0) {
      toast.error('Нужны получатели', { description: 'Выберите хотя бы одного сотрудника.' });
      return;
    }

    setCreating(true);
    try {
      const created = await dispatch(createAckDocument(payload));
      if (pendingFiles.length > 0) {
        try {
          for (const file of pendingFiles) {
            await dispatch(uploadAckDocumentFile(created.id, file));
          }
          toast.success('Черновик создан, файлы загружены');
        } catch {
          toast.warning('Черновик создан, но не все файлы удалось загрузить');
        }
      } else {
        toast.success('Черновик создан', { description: 'Добавьте файлы и опубликуйте.' });
      }
      setCreateOpen(false);
      await dispatch(fetchAckAdminDocuments({ page: 1, categoryId, includeArchived }));
      onSelectDocument(created.id);
    } catch {
      // apiFetch
    } finally {
      setCreating(false);
    }
  };

  const breakpoints = useDocumentsFlowBreakpoints();
  const baseColumns = useMemo(() => buildAckAdminGridColumns(variant), [variant]);
  const columns = useVisibleDocumentsFlowColumns(baseColumns, breakpoints);
  const totalPages = Math.max(1, Math.ceil(adminTotal / ACK_ADMIN_PAGE_SIZE));
  const advancedCount = (categoryId ? 1 : 0) + (includeArchived ? 1 : 0);
  const selectedCategory = categories.find((category) => category.id === categoryId);

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
        <div className="flex shrink-0 items-center gap-3">
          <AcknowledgmentNav />
          <p className="text-muted ms-auto hidden text-sm lg:block">Всего: {adminTotal}</p>
        </div>

        <div className="flex min-w-0 shrink-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
          {filtersOpen ? (
            <div className="order-2 flex min-w-0 flex-wrap items-center gap-2 sm:contents">
              <Switch isSelected={includeArchived} onChange={setIncludeArchived} className="shrink-0">
                <Switch.Content>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                    Показать архив
                </Switch.Content>
              </Switch>
              <Select
                className="min-w-0 flex-1 sm:w-52 sm:flex-none"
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
            </div>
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
              isPending={adminLoading}
              onPress={advancedCount > 0 ? handleResetFilters : handleRefresh}
            >
              <ArrowRotateRight className="size-4" />
            </ButtonIcon>
            <ButtonIcon
              label="Новый документ"
              size="md"
              variant="primary"
              isDisabled={categories.length === 0}
              onPress={() => {
                resetForm();
                setCreateOpen(true);
              }}
            >
              <Plus className="size-4" />
            </ButtonIcon>
          </div>
        </div>

        {categories.length === 0 ? (
          <p className="text-warning shrink-0 text-sm">
            Сначала заведите категорию — без неё документ создать нельзя.
          </p>
        ) : null}

        {advancedCount > 0 ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {selectedCategory ? (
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
            ) : null}
            {includeArchived ? (
              <Chip className="max-w-full pe-1" color="accent" size="sm" variant="soft">
                <Chip.Label>Архив</Chip.Label>
                <ButtonIcon
                  label="Убрать фильтр: архив"
                  className="text-inherit max-h-4 max-w-4 min-h-4 min-w-4 shrink-0 hover:bg-transparent"
                  size="sm"
                  variant="ghost"
                  onPress={() => setIncludeArchived(false)}
                >
                  <Xmark className="size-3" />
                </ButtonIcon>
              </Chip>
            ) : null}
          </div>
        ) : null}

        <div className="w-full min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {adminLoading && adminItems.length === 0 ? (
            <div className="flex h-full min-h-48 items-center justify-center">
              <Spinner color="accent" size="lg" />
            </div>
          ) : null}

          {adminError ? (
            <p className="text-danger text-sm" role="alert">
              {adminError}
            </p>
          ) : null}

          {!adminLoading && visibleItems.length === 0 ? (
            <EmptyState>
              <EmptyState.Header>
                <EmptyState.Media variant="icon">
                  <FileText className="size-6" />
                </EmptyState.Media>
                <EmptyState.Title>Документов нет</EmptyState.Title>
                <EmptyState.Description>
                  Создайте черновик, приложите файл и опубликуйте — тогда он появится у сотрудников.
                </EmptyState.Description>
              </EmptyState.Header>
            </EmptyState>
          ) : null}

          {visibleItems.length > 0 ? (
            <AcknowledgmentGroupedDocumentsGrid
              ariaLabel="Реестр документов к ознакомлению"
              columns={columns}
              documents={visibleItems}
              selectedDocumentId={selectedDocumentId}
              onRowContextMenu={handleRowContextMenu}
              onRowPointerEnter={handleRowPointerEnter}
              onRowPointerLeave={handleRowPointerLeave}
              onSelectDocument={handleSelectRow}
            />
          ) : null}
        </div>

        {adminTotal > ACK_ADMIN_PAGE_SIZE ? (
          <Pagination
            currentPage={adminPage}
            totalPages={totalPages}
            totalItems={adminTotal}
            itemsPerPage={ACK_ADMIN_PAGE_SIZE}
            isLoading={adminLoading}
            onPageChange={(page) =>
              void dispatch(fetchAckAdminDocuments({ page, categoryId, includeArchived }))
            }
          />
        ) : null}
      </Widget>

      <InventorySheet
        isOpen={createOpen}
        title="Новый документ"
        hint="Пока файла нет, публиковать нечего — его можно приложить здесь или на карточке черновика."
        submitLabel="Создать черновик"
        canSubmit={Boolean(title.trim() && formCategoryId)}
        isSubmitting={creating || actionLoading}
        onOpenChange={setCreateOpen}
        onSubmit={() => void handleCreate()}
      >
        <AcknowledgmentDocumentForm
          categories={categories}
          title={title}
          description={description}
          categoryId={formCategoryId}
          audience={audience}
          deadline={deadline}
          assignees={assignees}
          pendingFiles={pendingFiles}
          pendingFilesDisabled={creating || actionLoading}
          onTitleChange={setTitle}
          onDescriptionChange={setDescription}
          onCategoryIdChange={setFormCategoryId}
          onAudienceChange={setAudience}
          onDeadlineChange={setDeadline}
          onAssigneesChange={setAssignees}
          onPendingFilesChange={setPendingFiles}
        />
      </InventorySheet>

      <DocumentRowHoverPreview
        data={hoverPreviewData}
        anchorRect={hoveredRow?.anchorRect ?? null}
        pointer={hoveredRow?.pointer ?? null}
        variant={variant}
        onPointerEnter={handleHoverCardPointerEnter}
        onPointerLeave={handleHoverCardPointerLeave}
        onOpenQuickPreview={() => {
          if (!hoveredRow) return;
          const doc = hoveredRow.item;
          dismissHoverPreview();
          setQuickPreviewDoc(doc);
        }}
        onOpenPanel={() => {
          if (!hoveredRow) return;
          const doc = hoveredRow.item;
          dismissHoverPreview();
          onSelectDocument(doc.id);
        }}
        onCopyId={() => {
          if (!hoveredRow) return;
          const doc = hoveredRow.item;
          void copyTextToClipboard(`#${doc.id} — ${doc.title}`, 'Номер и название скопированы');
        }}
      />

      <DocumentRowContextMenu
        isOpen={contextMenuRow !== null}
        position={contextMenuRow?.position ?? null}
        title={contextMenuRow ? `#${contextMenuRow.item.id} · ${contextMenuRow.item.title}` : undefined}
        actions={contextMenuActions}
        onClose={closeContextMenu}
      />

      <DocumentQuickPreviewModal
        isOpen={quickPreviewDoc !== null}
        data={quickPreviewData}
        onOpenChange={(open) => {
          if (!open) setQuickPreviewDoc(null);
        }}
        onOpenPanel={
          quickPreviewDoc
            ? () => {
              onSelectDocument(quickPreviewDoc.id);
            }
            : undefined
        }
        onCopyTitle={
          quickPreviewDoc
            ? () => {
              void copyTextToClipboard(
                `#${quickPreviewDoc.id} — ${quickPreviewDoc.title}`,
                'Номер и название скопированы',
              );
            }
            : undefined
        }
      />

      <PrototypeVariantSwitcher />
    </div>
  );
}
