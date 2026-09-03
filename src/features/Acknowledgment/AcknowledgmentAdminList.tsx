'use client';

import { ArrowRotateRight, FileText, Funnel, Plus, Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Label, ListBox, Select, Spinner, Switch } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { Pagination } from '@/components/Pagination';
import { toast } from '@/components/Toast';
import { DocumentsFlowDocumentsGrid } from '@/features/DocumentsFlow/DocumentsFlowDataGrid/DocumentsFlowDocumentsGrid';
import { useDocumentsFlowBreakpoints } from '@/features/DocumentsFlow/DocumentsFlowDataGrid/useDocumentsFlowBreakpoints';
import { useVisibleDocumentsFlowColumns } from '@/features/DocumentsFlow/DocumentsFlowDataGrid/useVisibleDocumentsFlowColumns';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { InventorySheet } from '@/features/Inventory/components/InventorySheet';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  createAckDocument,
  fetchAckAdminDocuments,
  fetchAckCategories,
  uploadAckDocumentFile,
} from '@/redux/acknowledgment/acknowledgmentThunk';
import type { AckAssignee, AckAudience } from '@/types/features/acknowledgment';

import { ACK_ADMIN_GRID_COLUMNS } from './acknowledgmentAdminGridColumns';
import { AcknowledgmentDocumentForm, buildAckDocumentPayload } from './AcknowledgmentDocumentForm';
import { AcknowledgmentNav } from './AcknowledgmentNav';
import { ACK_ADMIN_PAGE_SIZE } from './constants';

type AcknowledgmentAdminListProps = {
  detailPanelToggle?: ReactNode;
  selectedDocumentId: number | null;
  onSelectDocument: (documentId: number) => void;
};

export function AcknowledgmentAdminList({
  detailPanelToggle,
  selectedDocumentId,
  onSelectDocument,
}: AcknowledgmentAdminListProps) {
  const dispatch = useAppDispatch();
  const { adminItems, adminTotal, adminPage, adminLoading, adminError, categories, actionLoading } =
    useAppSelector((state) => state.acknowledgment);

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

  const selectedRowKeys = useMemo(() => {
    if (selectedDocumentId == null) return new Set<string | number>();
    return new Set([selectedDocumentId]);
  }, [selectedDocumentId]);

  const handleRowSelect = useCallback(
    (key: string | number) => {
      const docId = Number(key);
      if (Number.isFinite(docId)) onSelectDocument(docId);
    },
    [onSelectDocument],
  );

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
  const columns = useVisibleDocumentsFlowColumns(ACK_ADMIN_GRID_COLUMNS, breakpoints);
  const totalPages = Math.max(1, Math.ceil(adminTotal / ACK_ADMIN_PAGE_SIZE));
  const advancedCount = (categoryId ? 1 : 0) + (includeArchived ? 1 : 0);
  const selectedCategory = categories.find((category) => category.id === categoryId);

  return (
    <div className="flex w-full min-w-0 flex-col p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden lg:pe-0">
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
        <AcknowledgmentNav className="shrink-0" />

        <div className="flex shrink-0 flex-wrap items-start justify-between gap-3">
          <div className="hidden min-w-0 lg:block">
            <p className="text-muted text-sm">Всего: {adminTotal}</p>
          </div>
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:flex-initial">
            <div className="w-full min-w-0 sm:w-64">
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
            {detailPanelToggle}
          </div>
        </div>

        {categories.length === 0 ? (
          <p className="text-warning shrink-0 text-sm">
            Сначала заведите категорию — без неё документ создать нельзя.
          </p>
        ) : null}

        {filtersOpen || advancedCount > 0 ? (
          <div className="flex shrink-0 flex-col gap-3">
            {filtersOpen ? (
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
            ) : null}

            {advancedCount > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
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
            <DocumentsFlowDocumentsGrid
              ariaLabel="Реестр документов к ознакомлению"
              columns={columns}
              data={visibleItems}
              getRowId={(row) => row.id}
              selectedRowKeys={selectedRowKeys}
              onRowSelect={handleRowSelect}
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
    </div>
  );
}
