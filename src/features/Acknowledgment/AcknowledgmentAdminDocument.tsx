'use client';

import { Badge, Button, Skeleton, Spinner, Table, Tabs } from '@heroui/react';
import { Segment, Widget } from '@heroui-pro/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import {
  getDocumentStatusSegmentItemClass,
  resolveDocumentStatusChipColor,
} from '@/features/DocumentsFlow/DocumentDetail/documentStatusColors';
import { DocumentDetailBackButton } from '@/features/DocumentsFlow/DocumentDetailBackButton';
import { cn, formatDate, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { ackAdminDocumentCleared } from '@/redux/acknowledgment/acknowledgmentSlice';
import {
  archiveAckDocument,
  deleteAckDocument,
  deleteAckDocumentFile,
  fetchAckAdminDocument,
  fetchAckAdminReport,
  fetchAckSelectedAssignees,
  publishAckDocument,
  updateAckDocument,
  uploadAckDocumentFile,
} from '@/redux/acknowledgment/acknowledgmentThunk';
import type { AckAssignee, AckAudience, AckReportFilter } from '@/types/features/acknowledgment';

import { ACK_REPORT_FILTERS, ACK_REPORT_PAGE_SIZE } from './constants';
import { AcknowledgmentDetailHeader } from './AcknowledgmentDetailHeader';
import { AcknowledgmentDocumentForm, buildAckDocumentPayload } from './AcknowledgmentDocumentForm';
import { AcknowledgmentFiles } from './AcknowledgmentFiles';
import {
  AcknowledgmentLifecycleChip,
  AcknowledgmentOverdueChip,
  AcknowledgmentStatsChips,
  AcknowledgmentStatusChip,
} from './AcknowledgmentStatusChip';
import { ackCoveragePercent, ackLifecycle, ackReportFilterCount } from './utils';

import '@/features/DocumentsFlow/documentsFlowResizable.css';

type AcknowledgmentAdminDocumentDetailPanelProps = {
  documentId: number;
  onBack?: () => void;
};

export function AcknowledgmentAdminDocumentDetailPanel({
  documentId,
  onBack,
}: AcknowledgmentAdminDocumentDetailPanelProps) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const {
    adminDocument: storeDocument,
    adminDocumentLoading,
    adminDocumentError,
    categories,
    adminItems,
    reportItems,
    reportTotal,
    reportPage,
    reportLoading,
    actionLoading,
  } = useAppSelector((state) => state.acknowledgment);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [audience, setAudience] = useState<AckAudience>('ALL');
  const [deadline, setDeadline] = useState('');
  // null — состав адресной аудитории ещё не загружен (FE-07).
  const [assignees, setAssignees] = useState<AckAssignee[] | null>(null);
  const [reportFilter, setReportFilter] = useState<'' | AckReportFilter>('');
  const [uploading, setUploading] = useState(false);
  /** Для какого документа форма уже заполнена детальной карточкой (FE-08). */
  const prefilledRef = useRef<number | null>(null);
  /** Для какого документа состав уже запрошен: не перезапрашивать по каждой ссылке document. */
  const assigneesRequestedRef = useRef<number | null>(null);
  const documentIdRef = useRef(documentId);
  /** Номер попытки загрузки состава: сброс ref сам эффект не перезапускает. */
  const [assigneesAttempt, setAssigneesAttempt] = useState(0);

  useEffect(() => {
    documentIdRef.current = documentId;
    prefilledRef.current = null;
    assigneesRequestedRef.current = null;
    setReportFilter('');
    setAssignees(null);
    void dispatch(fetchAckAdminDocument(documentId)).catch(() => {
      // Ошибка уже в adminDocumentError
    });
  }, [dispatch, documentId]);

  useEffect(() => {
    return () => {
      dispatch(ackAdminDocumentCleared());
    };
  }, [dispatch]);

  const document =
    storeDocument?.id === documentId
      ? storeDocument
      : (adminItems.find((row) => row.id === documentId) ?? storeDocument);
  const detailReady = storeDocument?.id === documentId;

  // Двухфазное заполнение: сначала превью из списка (без описания), потом
  // детальная карточка. Заполненной форма считается только после детальной —
  // и дальше фоновые обновления стора (отчёт, файлы) правки не затирают (FE-08).
  useLayoutEffect(() => {
    if (!document || document.id !== documentId) return;
    if (prefilledRef.current === documentId) return;
    setTitle(document.title);
    setCategoryId(document.category?.id ?? null);
    setAudience(document.audience);
    setDeadline(document.deadline ?? '');
    if (detailReady && storeDocument) {
      setDescription(storeDocument.description ?? '');
      prefilledRef.current = documentId;
    }
  }, [detailReady, document, documentId, storeDocument]);

  useEffect(() => {
    if (!document || document.id !== documentId || document.audience !== 'SELECTED' || !document.isDraft) {
      return;
    }
    if (assigneesRequestedRef.current === documentId) return;
    assigneesRequestedRef.current = documentId;
    const requestedFor = documentId;
    void dispatch(fetchAckSelectedAssignees(document.id))
      .then((people) => {
        if (documentIdRef.current === requestedFor) setAssignees(people);
      })
      .catch(() => {
        // Ошибка не должна оставлять ложный пустой список: пробуем ещё раз
        // (ограниченно), а до успеха форма держит «Загружаем состав…».
        if (documentIdRef.current === requestedFor) {
          setAssignees(null);
          assigneesRequestedRef.current = null;
          setAssigneesAttempt((attempt) => (attempt < 3 ? attempt + 1 : attempt));
        }
      });
    // assigneesAttempt — намеренно в зависимостях: это триггер повтора.
  }, [dispatch, document, documentId, assigneesAttempt]);

  const life = document && document.id === documentId ? ackLifecycle(document) : null;
  const isDraft = life?.key === 'draft';
  const isPublished = life?.key === 'published';
  const files = storeDocument?.files ?? [];
  const stats = document?.stats;
  const showReport =
    document &&
    document.id === documentId &&
    (isPublished || life?.key === 'archived' || document.audience === 'SELECTED');

  const handleSave = async () => {
    if (!document || !detailReady) return;
    if (isDraft && audience === 'SELECTED' && (assignees?.length ?? 0) === 0) {
      toast.error('Нужны получатели', { description: 'Выберите хотя бы одного сотрудника.' });
      return;
    }
    const payload = buildAckDocumentPayload({
      title,
      description,
      categoryId,
      audience,
      deadline,
      assignees,
      includeAudience: isDraft,
    });
    if (!payload) return;
    try {
      await dispatch(updateAckDocument(document.id, payload));
      toast.success('Сохранено');
    } catch {
      // apiFetch
    }
  };

  const handleUpload = async (picked: File[]) => {
    if (!document || !detailReady) return;
    setUploading(true);
    try {
      for (const file of picked) {
        await dispatch(uploadAckDocumentFile(document.id, file));
      }
    } catch {
      // apiFetch
    } finally {
      setUploading(false);
    }
  };

  const handlePublish = async () => {
    if (!document || !detailReady) return;
    if (files.length === 0) {
      toast.error('Нужен файл', { description: 'Ознакомление без документа публиковать нельзя.' });
      return;
    }
    const ok = await confirmDialog({
      title: 'Опубликовать документ?',
      message: 'Он появится у сотрудников, счётчик неотмеченных вырастет. Файлы и аудиторию после этого не сменить.',
      confirmLabel: 'Опубликовать',
    });
    if (!ok) return;
    try {
      await dispatch(publishAckDocument(document.id));
      await dispatch(fetchAckAdminReport(document.id, { page: 1 }));
      toast.success('Документ опубликован');
    } catch {
      // apiFetch
    }
  };

  const handleArchive = async () => {
    if (!document || !detailReady) return;
    const ok = await confirmDialog({
      title: 'Отправить в архив?',
      message: 'Документ утратит силу: пропадёт из списков сотрудников. Разархивирования нет.',
      confirmLabel: 'В архив',
      danger: true,
    });
    if (!ok) return;
    try {
      await dispatch(archiveAckDocument(document.id));
      toast.success('Документ в архиве');
    } catch {
      // apiFetch
    }
  };

  const handleDelete = async () => {
    if (!document || !detailReady) return;
    const ok = await confirmDialog({
      title: 'Удалить черновик?',
      message: `«${document.title}» будет удалён. Опубликованный документ удалить нельзя — только архив.`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) return;
    try {
      await dispatch(deleteAckDocument(document.id));
      toast.success('Черновик удалён');
      onBack?.();
    } catch {
      // apiFetch
    }
  };

  const loadReport = (page: number, filter: '' | AckReportFilter) => {
    if (!document || !detailReady) return;
    void dispatch(fetchAckAdminReport(document.id, { page, filter }));
  };

  if (!document) {
    if (adminDocumentError) {
      return (
        <p className="text-danger px-4 py-6 text-sm" role="alert">
          Документ не найден.
        </p>
      );
    }
    if (adminDocumentLoading || !adminDocumentError) {
      return (
        <div className="flex min-h-full flex-1 items-center justify-center p-6">
          <Spinner color="accent" size="lg" />
        </div>
      );
    }
    return null;
  }

  return (
    <Tabs
      className="documents-flow-detail-tabs documents-flow-detail-tabs--flush documents-flow-detail-tabs--clip flex h-full min-h-0 w-full flex-col"
      defaultSelectedKey="main"
    >
      <div className="min-w-0 w-full shrink-0 px-4 pt-4">
        <AcknowledgmentDetailHeader
          title={document.title}
          meta={[
            `№ ${document.id}`,
            document.category?.name,
            document.deadline ? `Срок: ${formatDate(document.deadline)}` : 'Без срока',
            isDraft
              ? 'Правится целиком. Публикация — когда есть файл.'
              : 'Файлы и аудитория после публикации не меняются.',
          ]
            .filter(Boolean)
            .join(' · ')}
          leading={onBack ? <DocumentDetailBackButton onBack={onBack} /> : null}
          chips={
            <>
              <AcknowledgmentLifecycleChip document={document} />
              {document.isOverdue ? <AcknowledgmentOverdueChip /> : null}
            </>
          }
        >
          <Tabs.ListContainer className="min-w-0 px-0">
            <Tabs.List
              aria-label="Разделы документа"
              className="w-full overflow-x-auto overflow-y-clip [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <Tabs.Tab id="main" className="min-w-0 flex-1 px-2 text-xs sm:px-3 sm:text-sm">
                Основное
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="files" className="min-w-0 flex-1 px-2 text-xs sm:px-3 sm:text-sm">
                <span className="inline-flex items-center gap-1.5">
                  Файлы
                  {files.length > 0 ? (
                    <Badge
                      className="static aspect-square min-h-7 min-w-7 rounded-full transform-none font-semibold tabular-nums"
                      color="accent"
                      size="md"
                      variant="soft"
                    >
                      {files.length}
                    </Badge>
                  ) : null}
                </span>
                <Tabs.Indicator />
              </Tabs.Tab>
              {showReport ? (
                <Tabs.Tab id="report" className="min-w-0 flex-1 px-2 text-xs sm:px-3 sm:text-sm">
                  Отчёт
                  <Tabs.Indicator />
                </Tabs.Tab>
              ) : null}
            </Tabs.List>
          </Tabs.ListContainer>
        </AcknowledgmentDetailHeader>
      </div>

      <Tabs.Panel id="main" className="flex flex-col gap-3 px-4 py-3">
        <Widget className="flex flex-col gap-4 p-4">
          <p className="text-muted text-xs">
            {isDraft
              ? 'Черновик правится целиком. Публикация — отдельным действием, когда есть файл.'
              : 'Название, описание, срок и категорию ещё можно поправить. Файлы и аудитория — нет.'}
          </p>
          <AcknowledgmentDocumentForm
            categories={categories}
            title={title}
            description={description}
            categoryId={categoryId}
            audience={audience}
            deadline={deadline}
            assignees={assignees}
            audienceLocked={!isDraft}
            onTitleChange={setTitle}
            onDescriptionChange={setDescription}
            onCategoryIdChange={setCategoryId}
            onAudienceChange={setAudience}
            onDeadlineChange={setDeadline}
            onAssigneesChange={setAssignees}
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            <Button
              className="w-full sm:w-auto"
              variant="primary"
              isDisabled={
                actionLoading
                || !title.trim()
                || !categoryId
                || (isDraft && audience === 'SELECTED' && assignees === null)
              }
              onPress={() => void handleSave()}
            >
              Сохранить
            </Button>
            {isDraft ? (
              <>
                <Button
                  className="w-full sm:w-auto"
                  variant="secondary"
                  isDisabled={actionLoading || files.length === 0}
                  onPress={() => void handlePublish()}
                >
                  Опубликовать
                </Button>
                <Button
                  className="w-full sm:w-auto"
                  variant="danger"
                  isDisabled={actionLoading}
                  onPress={() => void handleDelete()}
                >
                  Удалить черновик
                </Button>
              </>
            ) : null}
            {isPublished ? (
              <Button
                className="w-full sm:w-auto"
                variant="danger"
                isDisabled={actionLoading}
                onPress={() => void handleArchive()}
              >
                В архив
              </Button>
            ) : null}
          </div>
        </Widget>
      </Tabs.Panel>

      <Tabs.Panel id="files" className="flex flex-col gap-3 px-4 pt-3 pb-4">
        <AcknowledgmentFiles
          documentId={storeDocument?.id ?? document.id}
          files={files}
          canUpload={Boolean(isDraft && detailReady)}
          isUploading={uploading}
          onUpload={isDraft && detailReady ? handleUpload : undefined}
          onDelete={
            isDraft && detailReady
              ? (file) => dispatch(deleteAckDocumentFile(document.id, file.id))
              : undefined
          }
        />
      </Tabs.Panel>

      {showReport ? (
        <Tabs.Panel id="report" className="flex flex-col gap-3 px-4 py-3">
          {stats && !isDraft ? (
            <Widget className="flex flex-col gap-3 p-4">
              <Widget.Title>Охват</Widget.Title>
              <p className="text-sm font-medium tabular-nums">
                {stats.done} из {stats.total} · {ackCoveragePercent(stats.done, stats.total)}%
              </p>
              <div className="bg-default h-2 overflow-hidden rounded-full">
                <div
                  className="bg-accent h-full rounded-full"
                  style={{ width: `${ackCoveragePercent(stats.done, stats.total)}%` }}
                />
              </div>
              <AcknowledgmentStatsChips stats={stats} />
              {document.audience === 'ALL' ? (
                <p className="text-muted text-xs">
                  Знаменатель живой: завтра принятый сотрудник сам попадёт в отчёт.
                </p>
              ) : null}
            </Widget>
          ) : null}

          <Widget className="flex flex-col gap-3 p-4">
            <Widget.Title>Отчёт</Widget.Title>
            <Segment
              aria-label="Фильтр отчёта"
              className="document-status-segment w-full min-w-0 flex-wrap gap-2"
              selectedKey={reportFilter || 'all'}
              size="sm"
              onSelectionChange={(key) => {
                const next = String(key) === 'all' ? '' : (String(key) as AckReportFilter);
                setReportFilter(next);
                loadReport(1, next);
              }}
            >
              {ACK_REPORT_FILTERS.map((item) => {
                const count = ackReportFilterCount(stats, item.id);
                const color = resolveDocumentStatusChipColor(item.id || null, item.label);

                return (
                  <Segment.Item
                    key={item.id || 'all'}
                    className={cn('min-w-fit flex-1', getDocumentStatusSegmentItemClass(color))}
                    id={item.id || 'all'}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {item.label}
                      {count != null ? (
                        <Badge
                          className="static transform-none font-semibold tabular-nums"
                          color={color === 'completed' ? 'default' : color}
                          size="sm"
                          variant="soft"
                        >
                          {count}
                        </Badge>
                      ) : null}
                    </span>
                  </Segment.Item>
                );
              })}
            </Segment>

            {reportLoading && reportItems.length === 0 ? (
              <Skeleton className="h-40 w-full rounded-xl" />
            ) : null}

            {reportItems.length > 0 ? (
              <Table variant="primary">
                <Table.ScrollContainer className="overflow-x-auto">
                  <Table.Content aria-label="Отчёт по ознакомлению" className="w-full min-w-[640px]">
                    <Table.Header className="[&_th]:bg-surface-secondary">
                      <Table.Column isRowHeader>Сотрудник</Table.Column>
                      <Table.Column className="w-[220px]">Статус</Table.Column>
                      <Table.Column>Комментарий</Table.Column>
                      <Table.Column className="w-[160px]">Когда</Table.Column>
                    </Table.Header>
                    <Table.Body>
                      {reportItems.map((row) => (
                        <Table.Row key={row.userId} id={String(row.userId)}>
                          <Table.Cell className="font-medium">{row.name}</Table.Cell>
                          <Table.Cell>
                            <AcknowledgmentStatusChip status={row.status} label={row.statusLabel} />
                          </Table.Cell>
                          <Table.Cell>
                            <span className="line-clamp-2 text-sm">{row.comment || '—'}</span>
                          </Table.Cell>
                          <Table.Cell className="text-muted text-xs">
                            {row.actedAt ? formatDateTimeHumanized(row.actedAt) : '—'}
                          </Table.Cell>
                        </Table.Row>
                      ))}
                    </Table.Body>
                  </Table.Content>
                </Table.ScrollContainer>
              </Table>
            ) : !reportLoading ? (
              <p className="text-muted text-sm">В этом срезе никого нет.</p>
            ) : null}

            {reportTotal > ACK_REPORT_PAGE_SIZE ? (
              <Pagination
                currentPage={reportPage}
                totalPages={Math.max(1, Math.ceil(reportTotal / ACK_REPORT_PAGE_SIZE))}
                totalItems={reportTotal}
                itemsPerPage={ACK_REPORT_PAGE_SIZE}
                isLoading={reportLoading}
                onPageChange={(page) => loadReport(page, reportFilter)}
              />
            ) : null}

            <p className="text-muted text-xs">
              Выгрузка в файл не предусмотрена — при необходимости печать из браузера.
            </p>
          </Widget>
        </Tabs.Panel>
      ) : null}
    </Tabs>
  );
}

export default AcknowledgmentAdminDocumentDetailPanel;
