'use client';

import { FileText, Plus } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Label, ListBox, Select, Skeleton, Switch, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { toast } from '@/components/Toast';
import { InventorySheet } from '@/features/Inventory/components/InventorySheet';
import { formatDate } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  createAckDocument,
  fetchAckAdminDocuments,
  fetchAckCategories,
  uploadAckDocumentFile,
} from '@/redux/acknowledgment/acknowledgmentThunk';
import type { AckAssignee, AckAudience, AckDocument } from '@/types/features/acknowledgment';

import { ACK_ADMIN_PAGE_SIZE, hasAckOfficeRole } from './constants';
import { AcknowledgmentDocumentForm, buildAckDocumentPayload } from './AcknowledgmentDocumentForm';
import { AcknowledgmentNav } from './AcknowledgmentNav';
import { AcknowledgmentLifecycleChip } from './AcknowledgmentStatusChip';
import { ackCoveragePercent } from './utils';

function CoverageCell({ document }: { document: AckDocument }) {
  const stats = document.stats;
  if (!stats || document.isDraft || !document.publishedAt) {
    return <span className="text-muted text-xs">—</span>;
  }

  const percent = ackCoveragePercent(stats.done, stats.total);

  return (
    <div className="min-w-[140px]">
      <p className="text-xs font-medium tabular-nums">
        {stats.done} из {stats.total}
      </p>
      <div className="bg-default mt-1 h-1.5 overflow-hidden rounded-full">
        <div className="bg-accent h-full rounded-full" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-muted mt-1 text-[11px]">
        {stats.disagreed > 0 ? `${stats.disagreed} не согласны · ` : ''}
        ждут {stats.pending}
      </p>
    </div>
  );
}

export default function AcknowledgmentAdmin() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const { adminItems, adminTotal, adminPage, adminLoading, adminError, categories, actionLoading } =
    useAppSelector((state) => state.acknowledgment);
  const canManage = hasAckOfficeRole(userRoles);

  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [formCategoryId, setFormCategoryId] = useState<number | null>(null);
  const [audience, setAudience] = useState<AckAudience>('ALL');
  const [deadline, setDeadline] = useState('');
  const [assignees, setAssignees] = useState<AckAssignee[]>([]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!canManage) return;
    void dispatch(fetchAckCategories());
  }, [canManage, dispatch]);

  useEffect(() => {
    if (!canManage) return;
    void dispatch(fetchAckAdminDocuments({ page: 1, categoryId, includeArchived }));
  }, [canManage, categoryId, dispatch, includeArchived]);

  const totalPages = Math.max(1, Math.ceil(adminTotal / ACK_ADMIN_PAGE_SIZE));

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
      let filesUploaded = pendingFiles.length === 0;
      if (pendingFiles.length > 0) {
        try {
          for (const file of pendingFiles) {
            await dispatch(uploadAckDocumentFile(created.id, file));
          }
          filesUploaded = true;
        } catch {
          toast.warning('Черновик создан, но не все файлы удалось загрузить');
        }
      }
      if (filesUploaded) {
        toast.success(
          pendingFiles.length > 0 ? 'Черновик создан, файлы загружены' : 'Черновик создан',
          { description: pendingFiles.length > 0 ? undefined : 'Добавьте файлы и опубликуйте.' },
        );
      }
      setCreateOpen(false);
      router.push(`/acknowledgment/admin/${created.id}`);
    } catch {
      // apiFetch
    } finally {
      setCreating(false);
    }
  };

  if (!canManage) {
    return (
      <div className="p-4 text-sm text-danger">
        Реестр доступен только делопроизводству.
      </div>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-6 md:px-6">
      <AcknowledgmentNav />
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <Widget.Title>Реестр документов</Widget.Title>
            <p className="text-muted text-xs">
              Черновики видны только здесь. После публикации файлы и состав аудитории заморожены.
            </p>
          </div>
          <Button
            size="sm"
            variant="primary"
            isDisabled={categories.length === 0}
            onPress={() => {
              resetForm();
              setCreateOpen(true);
            }}
          >
            <Plus className="size-4" />
            Новый документ
          </Button>
        </div>

        {categories.length === 0 ? (
          <p className="text-warning text-sm">
            Сначала заведите категорию — без неё документ создать нельзя.
          </p>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Select
            className="w-full sm:max-w-xs"
            placeholder="Все категории"
            value={categoryId ? String(categoryId) : null}
            onChange={(next: Key | null) => {
              const raw = next ? String(next) : '';
              setCategoryId(raw && raw !== 'all' ? Number(raw) : null);
            }}
            aria-label="Категория"
          >
            <Label>Категория</Label>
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
          <Switch isSelected={includeArchived} onChange={setIncludeArchived}>
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              Показать архив
            </Switch.Content>
          </Switch>
        </div>

        {adminError ? (
          <p className="text-danger text-sm" role="alert">
            {adminError}
          </p>
        ) : null}

        {adminLoading && adminItems.length === 0 ? (
          <div className="space-y-2" aria-hidden>
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full rounded" />
            ))}
          </div>
        ) : null}

        {!adminLoading && adminItems.length === 0 ? (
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

        {adminItems.length > 0 ? (
          <>
            <div className="flex flex-col gap-2 md:hidden">
              {adminItems.map((document) => (
                <button
                  key={document.id}
                  type="button"
                  className="border-border bg-surface w-full rounded-2xl border p-3 text-left"
                  onClick={() => router.push(`/acknowledgment/admin/${document.id}`)}
                >
                  <div className="flex flex-wrap items-center gap-1">
                    <AcknowledgmentLifecycleChip document={document} />
                    {document.category ? (
                      <Chip size="sm" variant="soft">
                        <Chip.Label>{document.category.name}</Chip.Label>
                      </Chip>
                    ) : null}
                  </div>
                  <p className="mt-1 text-sm font-semibold">{document.title}</p>
                  <p className="text-muted mt-1 text-xs">
                    {document.deadline ? `до ${formatDate(document.deadline)} · ` : ''}
                    {document.audience === 'ALL' ? 'все' : 'выбранные'}
                  </p>
                  <CoverageCell document={document} />
                </button>
              ))}
            </div>

            <Table variant="primary" className="hidden md:block">
              <Table.ScrollContainer className="overflow-x-auto">
                <Table.Content aria-label="Реестр документов к ознакомлению" className="w-full min-w-[720px]">
                  <Table.Header className="[&_th]:bg-surface-secondary">
                    <Table.Column isRowHeader>Документ</Table.Column>
                    <Table.Column className="w-[140px]">Категория</Table.Column>
                    <Table.Column className="w-[120px]">Статус</Table.Column>
                    <Table.Column className="w-[120px]">Срок</Table.Column>
                    <Table.Column className="w-[180px]">Охват</Table.Column>
                  </Table.Header>
                  <Table.Body>
                    {adminItems.map((document) => (
                      <Table.Row
                        key={document.id}
                        id={String(document.id)}
                        className="cursor-pointer"
                        onAction={() => router.push(`/acknowledgment/admin/${document.id}`)}
                      >
                        <Table.Cell>
                          <p className="font-medium">{document.title}</p>
                          <p className="text-muted text-xs">
                            {document.audience === 'ALL' ? 'Все сотрудники' : 'Выбранные'}
                            {document.filesCount ? ` · ${document.filesCount} файл.` : ''}
                          </p>
                        </Table.Cell>
                        <Table.Cell>{document.category?.name ?? '—'}</Table.Cell>
                        <Table.Cell>
                          <AcknowledgmentLifecycleChip document={document} />
                        </Table.Cell>
                        <Table.Cell>{document.deadline ? formatDate(document.deadline) : 'без срока'}</Table.Cell>
                        <Table.Cell>
                          <CoverageCell document={document} />
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          </>
        ) : null}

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
    </div>
  );
}
