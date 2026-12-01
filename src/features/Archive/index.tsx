'use client';

import { ArrowUpFromLine, FileText, FunnelXmark } from '@gravity-ui/icons';
import { Button, Chip, Input, Label, Skeleton, Table, TextField } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { Pagination } from '@/components/Pagination';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  ARCHIVE_DEFAULT_FILTERS,
  archiveFiltersChanged,
  archiveGroupSelected,
} from '@/redux/archive/archiveSlice';
import {
  fetchArchiveDocuments,
  fetchArchiveDocumentTypes,
  fetchArchiveGroups,
  fetchArchiveTags,
  pollArchiveUploads,
} from '@/redux/archive/archiveThunk';
import type { ArchiveDocument, ArchiveSort } from '@/types/features/archive';

import { ArchiveDocumentSheet } from './ArchiveDocumentSheet';
import { ArchiveNav } from './ArchiveNav';
import { ArchiveSelect } from './ArchiveSelect';
import { ArchiveUploadSheet } from './ArchiveUploadSheet';
import { ArchiveUploadsBar } from './ArchiveUploadsBar';
import { ARCHIVE_SORTS, ARCHIVE_UPLOAD_POLL_MS } from './constants';
import { formatArchiveDate, formatArchiveUser } from './utils';

const SEARCH_DEBOUNCE_MS = 400;

/**
 * Архив документов: поиск по тексту (OCR) внутри своей группы, фильтры по типу,
 * тегу и дате. Группа — своё хранилище; чужие документы бэкенд не отдаёт вовсе.
 */
export default function ArchiveScreen() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const {
    groups, groupsLoaded, isAdmin, groupId, filters, items, total, pageSize, loading,
    tags, documentTypes, uploads,
  } = useAppSelector((state) => state.archive);

  const [searchDraft, setSearchDraft] = useState(filters.q);
  const [isUploadOpen, setUploadOpen] = useState(false);
  const [openedId, setOpenedId] = useState<number | null>(null);

  const group = groups.find((g) => g.id === groupId) ?? null;
  const canEdit = isAdmin || group?.myRole === 'editor';
  const hasPending = uploads.some((upload) => upload.status === 'pending');
  const opened: ArchiveDocument | null = items.find((doc) => doc.id === openedId) ?? null;

  const tagNames = useMemo(() => new Map(tags.map((tag) => [tag.id, tag.name])), [tags]);
  const typeNames = useMemo(() => new Map(documentTypes.map((t) => [t.id, t.name])), [documentTypes]);

  useEffect(() => {
    void dispatch(fetchArchiveGroups()).catch(() => undefined);
    void dispatch(fetchArchiveDocumentTypes()).catch(() => undefined);
  }, [dispatch]);

  useEffect(() => {
    if (groupId === null) return;
    void dispatch(fetchArchiveTags()).catch(() => undefined);
    void dispatch(pollArchiveUploads()).catch(() => undefined);
  }, [dispatch, groupId]);

  useEffect(() => {
    if (groupId === null) return;
    void dispatch(fetchArchiveDocuments()).catch(() => undefined);
  }, [dispatch, groupId, filters]);

  // Поиск — с задержкой, чтобы не дёргать OCR-индекс на каждую букву.
  useEffect(() => {
    if (searchDraft === filters.q) return;
    const timer = window.setTimeout(() => dispatch(archiveFiltersChanged({ q: searchDraft })), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [dispatch, searchDraft, filters.q]);

  useEffect(() => {
    setSearchDraft(ARCHIVE_DEFAULT_FILTERS.q);
  }, [groupId]);

  // Пока что-то распознаётся — спрашиваем статус; готовое сразу подтягиваем в список.
  useEffect(() => {
    if (!hasPending) return;
    const timer = window.setInterval(() => {
      void dispatch(pollArchiveUploads())
        .then((finished) => {
          if (finished > 0) void dispatch(fetchArchiveDocuments()).catch(() => undefined);
        })
        .catch(() => undefined);
    }, ARCHIVE_UPLOAD_POLL_MS);
    return () => window.clearInterval(timer);
  }, [dispatch, hasPending]);

  const hasFilters =
    filters.q !== '' || filters.documentTypeId !== null || filters.tagIds.length > 0
    || filters.createdFrom !== '' || filters.createdTo !== '';

  if (groupsLoaded && groups.length === 0) {
    return (
      <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6">
        <ArchiveNav className="mb-3" />
        <Widget className="p-4">
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <FileText className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>
                {isAdmin ? 'Разделов архива ещё нет' : 'Вам не открыт ни один раздел архива'}
              </EmptyState.Title>
              <EmptyState.Description>
                {isAdmin
                  ? 'Создайте группу, например «Бухгалтерия», и добавьте в неё сотрудников.'
                  : 'Доступ к разделам выдаёт администратор архива.'}
              </EmptyState.Description>
            </EmptyState.Header>
            {isAdmin ? (
              <EmptyState.Content>
                <Button variant="primary" size="sm" onPress={() => router.push('/archive/admin')}>
                  Управление архивом
                </Button>
              </EmptyState.Content>
            ) : null}
          </EmptyState>
        </Widget>
      </div>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6">
      <ArchiveNav className="mb-3" />
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1">
            <Widget.Title>Архив документов</Widget.Title>
            <p className="text-muted text-xs">Поиск идёт по тексту внутри документов, включая сканы.</p>
          </div>
          {groups.length > 1 ? (
            <ArchiveSelect
              label="Раздел"
              className="w-full sm:w-60"
              value={groupId !== null ? String(groupId) : ''}
              options={groups.map((g) => ({ value: String(g.id), label: g.name }))}
              onChange={(value) => value && dispatch(archiveGroupSelected(Number(value)))}
            />
          ) : (
            <Chip size="sm" variant="soft"><Chip.Label>{group?.name}</Chip.Label></Chip>
          )}
          {canEdit ? (
            <Button variant="primary" size="sm" onPress={() => setUploadOpen(true)}>
              <ArrowUpFromLine className="size-4" />
              Загрузить
            </Button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_auto_auto_1fr_auto]">
          <div className="flex flex-col gap-1 sm:col-span-2 xl:col-span-1">
            <Label>Поиск</Label>
            <DocumentsFlowTextFilter
              aria-label="Поиск по архиву"
              placeholder="Слова из текста или названия"
              value={searchDraft}
              onChange={setSearchDraft}
            />
          </div>
          <ArchiveSelect
            label="Тип"
            value={filters.documentTypeId !== null ? String(filters.documentTypeId) : ''}
            emptyLabel="Все"
            options={documentTypes.map((type) => ({ value: String(type.id), label: type.name }))}
            onChange={(value) => dispatch(archiveFiltersChanged({ documentTypeId: value ? Number(value) : null }))}
          />
          <ArchiveSelect
            label="Тег"
            value={filters.tagIds[0] !== undefined ? String(filters.tagIds[0]) : ''}
            emptyLabel="Все"
            options={tags.map((tag) => ({ value: String(tag.id), label: tag.name }))}
            onChange={(value) => dispatch(archiveFiltersChanged({ tagIds: value ? [Number(value)] : [] }))}
          />
          <TextField className="w-full">
            <Label>Дата с</Label>
            <Input
              type="date"
              value={filters.createdFrom}
              onChange={(event) => dispatch(archiveFiltersChanged({ createdFrom: event.target.value }))}
            />
          </TextField>
          <TextField className="w-full">
            <Label>по</Label>
            <Input
              type="date"
              value={filters.createdTo}
              onChange={(event) => dispatch(archiveFiltersChanged({ createdTo: event.target.value }))}
            />
          </TextField>
          <ArchiveSelect
            label="Порядок"
            value={filters.sort}
            isDisabled={filters.q !== ''}
            options={ARCHIVE_SORTS}
            onChange={(value) => value && dispatch(archiveFiltersChanged({ sort: value as ArchiveSort }))}
          />
          <ButtonIcon
            label="Сбросить фильтры"
            variant="ghost"
            isDisabled={!hasFilters}
            onPress={() => {
              setSearchDraft('');
              dispatch(archiveFiltersChanged({ ...ARCHIVE_DEFAULT_FILTERS, sort: filters.sort }));
            }}
          >
            <FunnelXmark className="size-4" />
          </ButtonIcon>
        </div>

        <ArchiveUploadsBar />

        {loading && items.length === 0 ? (
          <div className="space-y-1 px-2 py-3" aria-hidden>
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4 py-2.5">
                <Skeleton className="h-4 w-64 max-w-full flex-1 rounded" />
                <Skeleton className="h-4 w-24 rounded" />
                <Skeleton className="h-4 w-20 rounded" />
              </div>
            ))}
          </div>
        ) : null}

        {!loading && items.length === 0 && groupId !== null ? (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <FileText className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>{hasFilters ? 'Ничего не найдено' : 'В разделе пока нет документов'}</EmptyState.Title>
              <EmptyState.Description>
                {hasFilters
                  ? 'Попробуйте другие слова или сбросьте фильтры.'
                  : canEdit
                    ? 'Загрузите первые документы — текст сканов распознается автоматически.'
                    : 'Документы загружают сотрудники раздела.'}
              </EmptyState.Description>
            </EmptyState.Header>
          </EmptyState>
        ) : null}

        {items.length > 0 ? (
          <Table variant="primary">
            <Table.ScrollContainer className="overflow-x-auto">
              <Table.Content aria-label="Документы архива" className="w-full min-w-[720px]">
                <Table.Header className="[&_th]:bg-surface-secondary">
                  <Table.Column isRowHeader>Документ</Table.Column>
                  <Table.Column className="w-[160px]">Тип</Table.Column>
                  <Table.Column className="w-[200px]">Теги</Table.Column>
                  <Table.Column className="w-[110px]">Дата</Table.Column>
                  <Table.Column className="w-[180px]">Добавил</Table.Column>
                </Table.Header>
                <Table.Body>
                  {items.map((doc) => (
                    <Table.Row key={doc.id} id={String(doc.id)}>
                      <Table.Cell>
                        <Button
                          variant="ghost"
                          className="h-auto min-h-0 w-full justify-start px-0 py-0 text-left"
                          onPress={() => setOpenedId(doc.id)}
                        >
                          <span className="min-w-0">
                            <span className="text-foreground block truncate text-sm font-medium underline-offset-2 hover:underline">
                              {doc.title}
                            </span>
                            {doc.snippet ? (
                              <span className="text-muted line-clamp-2 block text-xs font-normal whitespace-normal">
                                {doc.snippet.map((part, index) =>
                                  part.match
                                    ? <mark key={index} className="bg-warning-soft text-foreground rounded px-0.5">{part.text}</mark>
                                    : <span key={index}>{part.text}</span>,
                                )}
                              </span>
                            ) : (
                              <span className="text-muted block truncate text-xs font-normal">{doc.originalFileName}</span>
                            )}
                          </span>
                        </Button>
                      </Table.Cell>
                      <Table.Cell>{doc.documentTypeId !== null ? (typeNames.get(doc.documentTypeId) ?? '—') : '—'}</Table.Cell>
                      <Table.Cell>
                        <div className="flex flex-wrap gap-1">
                          {doc.tagIds.map((id) => (
                            <Chip key={id} size="sm" variant="soft">
                              <Chip.Label>{tagNames.get(id) ?? '…'}</Chip.Label>
                            </Chip>
                          ))}
                        </div>
                      </Table.Cell>
                      <Table.Cell>{formatArchiveDate(doc.created)}</Table.Cell>
                      <Table.Cell className="text-muted text-sm">{formatArchiveUser(doc.uploadedBy)}</Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        ) : null}

        {total > pageSize ? (
          <Pagination
            currentPage={filters.page}
            totalPages={Math.ceil(total / pageSize)}
            totalItems={total}
            itemsPerPage={pageSize}
            isLoading={loading}
            onPageChange={(page) => dispatch(archiveFiltersChanged({ page }))}
          />
        ) : null}
      </Widget>

      <ArchiveUploadSheet isOpen={isUploadOpen} onOpenChange={setUploadOpen} />
      <ArchiveDocumentSheet
        document={opened}
        canEdit={canEdit}
        canDelete={isAdmin}
        onOpenChange={(open) => !open && setOpenedId(null)}
      />
    </div>
  );
}
