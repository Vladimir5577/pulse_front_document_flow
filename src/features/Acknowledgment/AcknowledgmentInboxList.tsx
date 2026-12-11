'use client';

import {
  ArrowRotateRight,
  ArrowUpRightFromSquare,
  CircleCheck,
  CircleExclamation,
  Clock,
  Copy,
  Eye,
  Funnel,
  LayoutSideContent,
  Link,
  Xmark,
} from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Button,
  Chip,
  Label,
  ListBox,
  Modal,
  Select,
  Spinner,
  TextArea,
  TextField,
} from '@heroui/react';
import { EmptyState, Segment, Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { Pagination } from '@/components/Pagination';
import { toast } from '@/components/Toast';
import { useDocumentsFlowBreakpoints } from '@/features/DocumentsFlow/DocumentsFlowDataGrid/useDocumentsFlowBreakpoints';
import { useVisibleDocumentsFlowColumns } from '@/features/DocumentsFlow/DocumentsFlowDataGrid/useVisibleDocumentsFlowColumns';
import {
  buildAckInboxPreviewData,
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
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  fetchAckCategories,
  fetchAckMyDocuments,
  setAckDocumentStatus,
} from '@/redux/acknowledgment/acknowledgmentThunk';
import type { AckDocument } from '@/types/features/acknowledgment';

import { buildAckInboxGridColumns } from './acknowledgmentInboxGridColumns';
import { AcknowledgmentGroupedDocumentsGrid } from './AcknowledgmentGroupedDocumentsGrid';
import { AcknowledgmentNav } from './AcknowledgmentNav';
import { ACK_MY_HISTORY_PAGE_SIZE } from './constants';
import { isAckStatusFinal } from './utils';

type InboxTab = 'pending' | 'history';

type AcknowledgmentInboxListProps = {
  selectedDocumentId: number | null;
  onSelectDocument: (documentId: number) => void;
  onClearSelection?: () => void;
};

export function AcknowledgmentInboxList({
  selectedDocumentId,
  onSelectDocument,
}: AcknowledgmentInboxListProps) {
  const dispatch = useAppDispatch();
  const {
    myItems,
    myTotal,
    myPage,
    myLoading,
    myError,
    categories,
    document: storeDocument,
    actionLoading,
  } = useAppSelector((state) => state.acknowledgment);
  const accessToken = useAppSelector((state) => state.auth.accessToken);

  const [tab, setTab] = useState<InboxTab>('pending');
  const [nameDraft, setNameDraft] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [quickPreviewDoc, setQuickPreviewDoc] = useState<AckDocument | null>(null);
  const [disagreeTarget, setDisagreeTarget] = useState<AckDocument | null>(null);
  const [disagreeComment, setDisagreeComment] = useState('');
  const [previewDetails, setPreviewDetails] = useState<Record<number, AckDocument>>({});
  const [loadingPreviewId, setLoadingPreviewId] = useState<number | null>(null);

  const { variant } = useDocumentsFlowPrototypeVariant();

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
    isModalOpen: quickPreviewDoc !== null || disagreeTarget !== null,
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
    return buildAckInboxPreviewData(doc, resolveDetail(doc.id), loadingPreviewId === doc.id);
  }, [hoveredRow, loadingPreviewId, resolveDetail]);

  const quickPreviewData = useMemo(() => {
    if (!quickPreviewDoc) return null;
    const latestRow = visibleItems.find((item) => item.id === quickPreviewDoc.id) ?? quickPreviewDoc;
    return buildAckInboxPreviewData(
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

  const handleSetQuickStatus = useCallback(
    async (doc: AckDocument, status: 'ACKNOWLEDGED' | 'LATER') => {
      try {
        await dispatch(setAckDocumentStatus(doc.id, status));
        clearCachedPreviewDetail(doc.id);
        toast.success('Отметка сохранена', {
          description:
            status === 'LATER'
              ? 'Документ останется в списке, пока не поставите окончательную отметку.'
              : 'Обязанность закрыта. Отметку уже не сменить.',
        });
      } catch {
        // apiFetch показал тост
      }
    },
    [clearCachedPreviewDetail, dispatch],
  );

  const handleDisagreeSubmit = async () => {
    if (!disagreeTarget) return;
    const trimmed = disagreeComment.trim();
    if (!trimmed) {
      toast.error('Нужен комментарий', {
        description: 'Для отметки «ознакомлен, не согласен» напишите, с чем не согласны.',
      });
      return;
    }

    try {
      await dispatch(setAckDocumentStatus(disagreeTarget.id, 'DISAGREED', trimmed));
      clearCachedPreviewDetail(disagreeTarget.id);
      setDisagreeTarget(null);
      setDisagreeComment('');
      toast.success('Отметка сохранена', {
        description: 'Обязанность закрыта. Отметку уже не сменить.',
      });
    } catch {
      // apiFetch показал тост
    }
  };

  const contextMenuActions = useMemo<DocumentContextMenuAction[]>(() => {
    if (!contextMenuRow) return [];
    const doc = contextMenuRow.item;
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
          window.open(`/acknowledgment/${doc.id}`, '_blank', 'noopener,noreferrer');
        },
      },
    ];

    if (!isAckStatusFinal(doc.myStatus)) {
      actions.push({
        id: 'ack-acknowledged',
        label: 'Отметить: Ознакомлен',
        icon: CircleCheck,
        section: 'domain',
        disabled: actionLoading,
        onSelect: () => handleSetQuickStatus(doc, 'ACKNOWLEDGED'),
      });
      if (doc.myStatus !== 'LATER') {
        actions.push({
          id: 'ack-later',
          label: 'Отметить: Ознакомлюсь позже',
          icon: Clock,
          section: 'domain',
          disabled: actionLoading,
          onSelect: () => handleSetQuickStatus(doc, 'LATER'),
        });
      }
      actions.push({
        id: 'ack-disagreed',
        label: 'Ознакомлен, не согласен…',
        icon: CircleExclamation,
        section: 'domain',
        disabled: actionLoading,
        onSelect: () => {
          setDisagreeTarget(doc);
          setDisagreeComment('');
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
              ? `${window.location.origin}/acknowledgment/${doc.id}`
              : `/acknowledgment/${doc.id}`;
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

    return actions;
  }, [actionLoading, contextMenuRow, handleSetQuickStatus, onSelectDocument]);

  const handleRefresh = () => {
    void dispatch(fetchAckMyDocuments({ history: tab === 'history', page: tab === 'history' ? myPage : 1 }));
  };

  const handleResetFilters = () => {
    setNameDraft('');
    setCategoryId(null);
  };

  const breakpoints = useDocumentsFlowBreakpoints();
  const baseColumns = useMemo(() => buildAckInboxGridColumns(variant), [variant]);
  const columns = useVisibleDocumentsFlowColumns(baseColumns, breakpoints);
  const totalPages = Math.max(1, Math.ceil(myTotal / ACK_MY_HISTORY_PAGE_SIZE));
  const advancedCount = (nameDraft.trim() ? 1 : 0) + (categoryId ? 1 : 0);
  const selectedCategory = categories.find((category) => category.id === categoryId);

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
        <div className="flex shrink-0 items-center gap-3">
          <AcknowledgmentNav />
          <p className="text-muted ms-auto hidden text-sm lg:block">Всего: {myTotal}</p>
        </div>

        <div className="flex min-w-0 shrink-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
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
              onRowContextMenu={handleRowContextMenu}
              onRowPointerEnter={handleRowPointerEnter}
              onRowPointerLeave={handleRowPointerLeave}
              onSelectDocument={handleSelectRow}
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

      <Modal.Backdrop
        className="z-50"
        isOpen={disagreeTarget !== null}
        onOpenChange={(open) => {
          if (!open && !actionLoading) {
            setDisagreeTarget(null);
            setDisagreeComment('');
          }
        }}
      >
        <Modal.Container placement="center">
          <Modal.Dialog className="max-w-md">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>Ознакомлен, не согласен</Modal.Heading>
              {disagreeTarget ? (
                <p className="text-muted mt-1 truncate text-xs">
                  #{disagreeTarget.id} · {disagreeTarget.title}
                </p>
              ) : null}
            </Modal.Header>
            <Modal.Body>
              <TextField isRequired className="w-full">
                <div className="flex w-full items-center justify-between gap-2">
                  <Label>Причина несогласия</Label>
                  {disagreeComment.trim() ? (
                    <Chip color="warning" size="sm" variant="soft">
                      <Chip.Label>Черновик</Chip.Label>
                    </Chip>
                  ) : null}
                </div>
                <TextArea
                  autoFocus
                  rows={4}
                  value={disagreeComment}
                  placeholder="Обязателен, если не согласны"
                  onChange={(event) => setDisagreeComment(event.target.value)}
                />
              </TextField>
            </Modal.Body>
            <Modal.Footer className="flex justify-end gap-2">
              <Button
                variant="primary"
                className="!bg-danger !text-white hover:!bg-danger/90"
                isDisabled={actionLoading || !disagreeComment.trim()}
                onPress={() => void handleDisagreeSubmit()}
              >
                {actionLoading ? <Spinner size="sm" color="current" /> : null}
                Сохранить
              </Button>
              <Button
                variant="secondary"
                isDisabled={actionLoading}
                onPress={() => {
                  setDisagreeTarget(null);
                  setDisagreeComment('');
                }}
              >
                Отмена
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>

      <PrototypeVariantSwitcher />
    </div>
  );
}
