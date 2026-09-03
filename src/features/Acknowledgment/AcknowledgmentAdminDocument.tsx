'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Button, Chip, Skeleton, Table } from '@heroui/react';
import { Segment, Widget } from '@heroui-pro/react';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { ackAdminDocumentCleared } from '@/redux/acknowledgment/acknowledgmentSlice';
import {
  archiveAckDocument,
  deleteAckDocument,
  deleteAckDocumentFile,
  fetchAckAdminDocument,
  fetchAckAdminReport,
  fetchAckCategories,
  fetchAckSelectedAssignees,
  publishAckDocument,
  updateAckDocument,
  uploadAckDocumentFile,
} from '@/redux/acknowledgment/acknowledgmentThunk';
import type { AckAssignee, AckAudience, AckReportFilter } from '@/types/features/acknowledgment';

import { ACK_REPORT_PAGE_SIZE, hasAckOfficeRole } from './constants';
import { AcknowledgmentDocumentForm, buildAckDocumentPayload } from './AcknowledgmentDocumentForm';
import { AcknowledgmentFiles } from './AcknowledgmentFiles';
import { AcknowledgmentNav } from './AcknowledgmentNav';
import { AcknowledgmentLifecycleChip, AcknowledgmentStatusChip } from './AcknowledgmentStatusChip';
import { ackCoveragePercent, ackLifecycle } from './utils';

const REPORT_FILTERS: ReadonlyArray<{ id: '' | AckReportFilter; label: string }> = [
  { id: '', label: 'Все' },
  { id: 'pending', label: 'Молчат' },
  { id: 'ACKNOWLEDGED', label: 'Ознакомлены' },
  { id: 'DISAGREED', label: 'Не согласны' },
  { id: 'LATER', label: 'Позже' },
];

export default function AcknowledgmentAdminDocument() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirmDialog = useConfirm();
  const params = useParams<{ id: string }>();
  const documentId = Number.parseInt(params.id, 10);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canManage = hasAckOfficeRole(userRoles);
  const {
    adminDocument: document,
    adminDocumentLoading,
    adminDocumentError,
    categories,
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
  const [assignees, setAssignees] = useState<AckAssignee[]>([]);
  const [reportFilter, setReportFilter] = useState<'' | AckReportFilter>('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!canManage || !Number.isFinite(documentId) || documentId <= 0) return;
    void dispatch(fetchAckCategories());
    void dispatch(fetchAckAdminDocument(documentId));
    return () => {
      dispatch(ackAdminDocumentCleared());
    };
  }, [canManage, dispatch, documentId]);

  useEffect(() => {
    if (!document) return;
    setTitle(document.title);
    setDescription(document.description ?? '');
    setCategoryId(document.category?.id ?? null);
    setAudience(document.audience);
    setDeadline(document.deadline ?? '');
  }, [document]);

  useEffect(() => {
    if (!document || document.audience !== 'SELECTED' || !document.isDraft) return;
    let cancelled = false;
    void dispatch(fetchAckSelectedAssignees(document.id)).then((people) => {
      if (!cancelled) setAssignees(people);
    });
    return () => {
      cancelled = true;
    };
  }, [dispatch, document]);

  if (!canManage) {
    return <div className="p-4 text-sm text-danger">Реестр доступен только делопроизводству.</div>;
  }

  const life = document ? ackLifecycle(document) : null;
  const isDraft = life?.key === 'draft';
  const isPublished = life?.key === 'published';
  const files = document?.files ?? [];
  const stats = document?.stats;
  const showReport = document && (isPublished || life?.key === 'archived' || document.audience === 'SELECTED');

  const handleSave = async () => {
    if (!document) return;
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
    if (!document) return;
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
    if (!document) return;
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
    if (!document) return;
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
    if (!document) return;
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
      router.push('/acknowledgment/admin');
    } catch {
      // apiFetch
    }
  };

  const loadReport = (page: number, filter: '' | AckReportFilter) => {
    if (!document) return;
    void dispatch(fetchAckAdminReport(document.id, { page, filter }));
  };

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-6 md:px-6">
      <AcknowledgmentNav />
      <div className="mb-3">
        <Button size="sm" variant="ghost" onPress={() => router.push('/acknowledgment/admin')}>
          <ArrowLeft className="size-4" />
          В реестр
        </Button>
      </div>

      {adminDocumentLoading && !document ? (
        <Widget className="flex flex-col gap-3 p-4">
          <Skeleton className="h-7 w-2/3 rounded" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </Widget>
      ) : null}

      {adminDocumentError && !document ? (
        <Widget className="p-4">
          <p className="text-danger text-sm" role="alert">
            Документ не найден.
          </p>
        </Widget>
      ) : null}

      {document ? (
        <div className="flex flex-col gap-4">
          <Widget className="flex flex-col gap-4 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <Widget.Title>{isDraft ? 'Черновик' : 'Документ'}</Widget.Title>
                <p className="text-muted text-xs">
                  {isDraft
                    ? 'Правится целиком. Публикация — отдельным действием, когда есть файл.'
                    : 'Название, описание, срок и категорию ещё можно поправить. Файлы и аудитория — нет.'}
                </p>
              </div>
              <AcknowledgmentLifecycleChip document={document} />
            </div>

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

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button
                className="w-full sm:w-auto"
                variant="primary"
                isDisabled={actionLoading || !title.trim() || !categoryId}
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

          <Widget className="flex flex-col gap-3 p-4">
            <Widget.Title>Файлы</Widget.Title>
            <AcknowledgmentFiles
              documentId={document.id}
              files={files}
              canUpload={isDraft}
              isUploading={uploading}
              onUpload={isDraft ? handleUpload : undefined}
              onDelete={
                isDraft
                  ? (file) => dispatch(deleteAckDocumentFile(document.id, file.id))
                  : undefined
              }
            />
          </Widget>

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
              <div className="flex flex-wrap gap-2 text-xs">
                <Chip size="sm" color="success" variant="soft">
                  <Chip.Label>ознакомлены {stats.acknowledged}</Chip.Label>
                </Chip>
                <Chip size="sm" color="danger" variant="soft">
                  <Chip.Label>не согласны {stats.disagreed}</Chip.Label>
                </Chip>
                <Chip size="sm" color="warning" variant="soft">
                  <Chip.Label>позже {stats.later}</Chip.Label>
                </Chip>
                <Chip size="sm" variant="soft">
                  <Chip.Label>молчат {stats.pending}</Chip.Label>
                </Chip>
              </div>
              {document.audience === 'ALL' ? (
                <p className="text-muted text-xs">
                  Знаменатель живой: завтра принятый сотрудник сам попадёт в отчёт.
                </p>
              ) : null}
            </Widget>
          ) : null}

          {showReport ? (
            <Widget className="flex flex-col gap-3 p-4">
              <Widget.Title>Отчёт</Widget.Title>
              <Segment
                aria-label="Фильтр отчёта"
                className="w-full"
                selectedKey={reportFilter || 'all'}
                size="sm"
                onSelectionChange={(key) => {
                  const next = String(key) === 'all' ? '' : (String(key) as AckReportFilter);
                  setReportFilter(next);
                  loadReport(1, next);
                }}
              >
                {REPORT_FILTERS.map((item) => (
                  <Segment.Item key={item.id || 'all'} className="min-w-fit flex-1" id={item.id || 'all'}>
                    {item.label}
                  </Segment.Item>
                ))}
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
                        <Table.Column className="w-[200px]">Статус</Table.Column>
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

              <p className="text-muted text-xs">Выгрузка в файл не предусмотрена — при необходимости печать из браузера.</p>
            </Widget>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
