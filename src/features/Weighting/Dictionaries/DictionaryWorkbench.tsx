'use client';

import { ArrowDownToLine, Database, Magnifier, Pencil, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Chip, Input, Label, Modal, Pagination, Spinner, Table, TextField } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { toast } from '@/components/Toast';
import { downloadAuthedFile } from '@/lib/download';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { store } from '@/redux/store';
import {
  deleteWeighingDictionaryItem,
  fetchWeighingDictionary,
  isWeighingDemoMode,
  restoreWeighingDictionaryItem,
} from '@/redux/weighing/weighingThunk';
import type {
  WeighingDictionaryDefinition,
  WeighingDictionaryField,
  WeighingDictionaryRecord,
} from '@/types/features/weighing';

import { WeightingPage } from '../WeightingPage';
import { DictionaryFormDialog } from './DictionaryFormDialog';

const PAGE_SIZE = 25;

interface DictionaryWorkbenchProps {
  definition: WeighingDictionaryDefinition;
}

function displayValue(
  field: WeighingDictionaryField,
  record: WeighingDictionaryRecord,
): React.ReactNode {
  const value = record[field.key];

  if (field.type === 'boolean') {
    return value ? (
      <Chip color="warning" size="sm" variant="soft">
        Да
      </Chip>
    ) : (
      <span className="text-muted">Нет</span>
    );
  }

  if (value === undefined || value === null || value === '') {
    return <span className="text-muted">—</span>;
  }

  if (field.type === 'select') {
    const option = field.options?.find((item) => item.value === String(value));
    return option?.label ?? String(value);
  }

  if (field.type === 'number') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed.toLocaleString('ru-RU') : String(value);
  }

  return String(value);
}

function TableSkeleton() {
  return (
    <div className="flex justify-center py-16">
      <Spinner color="accent" size="lg" />
    </div>
  );
}

export function DictionaryWorkbench({ definition }: DictionaryWorkbenchProps) {
  const dispatch = useAppDispatch();
  const { items, total, loading, error, saving, actionId } = useAppSelector(
    (state) => state.weighing.dictionaries,
  );

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [showDeleted, setShowDeleted] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<WeighingDictionaryRecord | null>(null);
  const [deletingRecord, setDeletingRecord] = useState<WeighingDictionaryRecord | null>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [dryRunImport, setDryRunImport] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reload = useCallback(() => {
    void dispatch(
      fetchWeighingDictionary({
        code: definition.code,
        page,
        pageSize: PAGE_SIZE,
        search: appliedSearch,
        includeDeleted: showDeleted,
      }),
    );
  }, [appliedSearch, definition.code, dispatch, page, showDeleted]);

  useEffect(() => {
    setPage(1);
    setSearchInput('');
    setAppliedSearch('');
  }, [definition.code]);

  useEffect(() => {
    reload();
  }, [reload]);

  const applySearch = () => {
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const columns = definition.fields.filter((field) => !field.formOnly);

  const renderPageNumbers = () => {
    const pages: number[] = [];
    for (let index = 1; index <= totalPages; index += 1) {
      pages.push(index);
    }
    return pages;
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const query = new URLSearchParams();
      if (appliedSearch) {
        query.set('search', appliedSearch);
      }
      await downloadAuthedFile(
        `/spa/api/weighing/dictionaries/${definition.code}/export.csv?${query.toString()}`,
        `${definition.code}-${new Date().toISOString().slice(0, 10)}.csv`,
      );
      toast.success('CSV сформирован');
    } catch (exportError) {
      toast.error(
        exportError instanceof Error ? exportError.message : 'Не удалось выгрузить справочник',
      );
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async (file: File) => {
    setImporting(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const token = store.getState().auth.accessToken;
      const response = await fetch(
        `/spa/api/weighing/dictionaries/${definition.code}/import.csv${
          dryRunImport ? '?dryRun=1' : ''
        }`,
        {
          method: 'POST',
          credentials: 'include',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          body: formData,
        },
      );
      const data = (await response.json()) as {
        error?: string;
        imported?: number;
        updated?: number;
        skipped?: number;
        errors?: string[];
      };
      if (!response.ok) {
        throw new Error(data.error ?? 'Не удалось импортировать справочник');
      }
      toast.success(
        `${dryRunImport ? 'Проверка. ' : ''}Создано: ${data.imported ?? 0}, обновлено: ${
          data.updated ?? 0
        }, пропущено: ${data.skipped ?? 0}`,
      );
      if (data.errors && data.errors.length > 0) {
        toast.error(`Ошибки: ${data.errors.slice(0, 3).join('; ')}`);
      }
      reload();
    } catch (importError) {
      toast.error(
        importError instanceof Error ? importError.message : 'Не удалось импортировать',
      );
    } finally {
      setImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRestore = async (record: WeighingDictionaryRecord) => {
    try {
      await dispatch(
        restoreWeighingDictionaryItem({ code: definition.code, id: record.id }),
      ).unwrap();
      toast.success('Запись восстановлена');
      reload();
    } catch (restoreError) {
      toast.error(
        typeof restoreError === 'string' ? restoreError : 'Не удалось восстановить запись',
      );
    }
  };

  const handleDelete = async () => {
    if (!deletingRecord) {
      return;
    }

    try {
      await dispatch(
        deleteWeighingDictionaryItem({ code: definition.code, id: deletingRecord.id }),
      ).unwrap();
      toast.success('Запись удалена');
      setDeletingRecord(null);

      if (items.length === 1 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      } else {
        reload();
      }
    } catch (deleteError) {
      toast.error(
        typeof deleteError === 'string' ? deleteError : 'Не удалось удалить запись',
      );
    }
  };

  return (
    <WeightingPage
      description={definition.description}
      eyebrow="Справочник"
      icon={<Database className="size-5" />}
      title={definition.title}
      actions={
        <>
          <Chip size="sm" variant="secondary">
            {total.toLocaleString('ru-RU')} записей
          </Chip>
          {isWeighingDemoMode ? (
            <Chip color="warning" size="sm" variant="soft">
              Демо-данные
            </Chip>
          ) : (
            <>
              <Button
                isDisabled={exporting}
                size="sm"
                variant="secondary"
                onPress={() => void handleExport()}
              >
                {exporting ? (
                  <Spinner color="current" size="sm" />
                ) : (
                  <ArrowDownToLine className="size-4" />
                )}
                CSV
              </Button>
              <Button
                isDisabled={importing}
                size="sm"
                variant="secondary"
                onPress={() => fileInputRef.current?.click()}
              >
                {importing ? <Spinner color="current" size="sm" /> : null}
                Импорт
              </Button>
              <label className="text-muted flex items-center gap-1 text-xs">
                <input
                  checked={dryRunImport}
                  className="accent-accent size-4"
                  type="checkbox"
                  onChange={(event) => setDryRunImport(event.target.checked)}
                />
                без сохранения
              </label>
              <Button
                size="sm"
                variant="tertiary"
                onPress={() =>
                  void downloadAuthedFile(
                    `/spa/api/weighing/dictionaries/${definition.code}/template.csv`,
                    `${definition.code}-template.csv`,
                  )
                }
              >
                Шаблон
              </Button>
              <input
                ref={fileInputRef}
                accept=".csv,text/csv"
                className="hidden"
                type="file"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    void handleImport(file);
                  }
                }}
              />
            </>
          )}
        </>
      }
    >
      <div className="text-muted flex flex-wrap items-center gap-3 text-xs">
        <span>
          Легаси-таблица: <code className="bg-default rounded px-1 py-0.5">{definition.legacyTable}</code>
        </span>
        <span>
          Тег прав: <code className="bg-default rounded px-1 py-0.5">{definition.accessTag}</code>
        </span>
      </div>

      <section className="border-separator/60 bg-surface rounded-xl border p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <form
            className="flex w-full flex-col gap-2 sm:max-w-md sm:flex-row sm:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              applySearch();
            }}
          >
            <TextField className="w-full">
              <Label className="sr-only">Поиск</Label>
              <Input
                fullWidth
                placeholder={`Поиск: ${definition.searchKeys.join(', ')}`}
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
            </TextField>
            <Button isDisabled={loading} type="submit" variant="secondary">
              <Magnifier className="size-4" />
              Найти
            </Button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <label className="text-muted flex items-center gap-2 text-xs">
              <input
                checked={showDeleted}
                className="accent-accent size-4"
                type="checkbox"
                onChange={(event) => {
                  setShowDeleted(event.target.checked);
                  setPage(1);
                }}
              />
              Показать удалённые
            </label>
            <Button
              size="sm"
              variant="primary"
              onPress={() => {
                setEditingRecord(null);
                setFormOpen(true);
              }}
            >
              <Plus className="size-4" />
              Добавить
            </Button>
          </div>
        </div>
      </section>

      <section className="border-separator/60 bg-surface overflow-hidden rounded-xl border">
        <div className="border-separator/50 flex items-center justify-between gap-2 border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Записи</h2>
          <span className="text-muted text-xs">
            {total.toLocaleString('ru-RU')} · страница {page} из {totalPages}
          </span>
        </div>

        <div>

          {error ? (
            <div className="border-danger/40 bg-danger-soft/40 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="text-sm font-medium">Не удалось загрузить справочник</p>
                <p className="text-muted text-sm">{error}</p>
                {!isWeighingDemoMode ? (
                  <p className="text-muted text-xs">
                Проверьте, что go_weighing_service запущен и доступен по
                    <code className="bg-default mx-1 rounded px-1 py-0.5">/spa/api/weighing</code>.
                  </p>
                ) : null}
              </div>
              <Button variant="secondary" onPress={reload}>
            Повторить
              </Button>
            </div>
          ) : null}

          {loading && items.length === 0 ? (
            <TableSkeleton />
          ) : !loading && items.length === 0 && !error ? (
            <EmptyState>
              <EmptyState.Header>
                <EmptyState.Media variant="icon">
                  <Magnifier className="size-6" />
                </EmptyState.Media>
                <EmptyState.Title>Записей нет</EmptyState.Title>
                <EmptyState.Description>
                  {appliedSearch
                    ? 'По запросу ничего не найдено. Измените поиск или сбросьте его.'
                    : 'Добавьте первую запись — она появится в списке и станет доступна в формах взвешивания.'}
                </EmptyState.Description>
              </EmptyState.Header>
            </EmptyState>
          ) : (
            <Table variant="primary">
              <Table.ScrollContainer>
                <Table.Content aria-label={definition.title} className="min-w-[720px]">
                  <Table.Header columns={[...columns.map((field) => ({ id: field.key, name: field.label, className: field.widthClassName })), { id: 'actions', name: '', className: 'w-[120px]' }]}>
                    {(column) => (
                      <Table.Column
                        isRowHeader={column.id === columns[0]?.key}
                        className={column.className}
                      >
                        {column.name}
                      </Table.Column>
                    )}
                  </Table.Header>
                  <Table.Body>
                    {items.map((record, index) => (
                      <Table.Row
                        key={record.id}
                        id={String(record.id)}
                        className={[
                          record.deleted ? 'opacity-60' : '',
                          index === items.length - 1 ? '[&_td]:border-b-0' : '',
                        ].join(' ').trim()}
                      >
                        {columns.map((field) => (
                          <Table.Cell key={field.key}>{displayValue(field, record)}</Table.Cell>
                        ))}
                        <Table.Cell>
                          <div className="flex items-center justify-end gap-1">
                            {record.deleted ? (
                              <Button
                                isDisabled={actionId === record.id}
                                size="sm"
                                variant="secondary"
                                onPress={() => void handleRestore(record)}
                              >
                            Восстановить
                              </Button>
                            ) : (
                              <>
                                <Button
                                  isIconOnly
                                  aria-label={`Изменить: ${definition.singular}`}
                                  size="sm"
                                  variant="ghost"
                                  onPress={() => {
                                    setEditingRecord(record);
                                    setFormOpen(true);
                                  }}
                                >
                                  <Pencil className="size-4" />
                                </Button>
                                <Button
                                  isIconOnly
                                  aria-label={`Удалить: ${definition.singular}`}
                                  isDisabled={actionId === record.id}
                                  size="sm"
                                  variant="ghost"
                                  onPress={() => setDeletingRecord(record)}
                                >
                                  <TrashBin className="text-danger size-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          )}

        </div>
      </section>

      {totalPages > 1 ? (
        <Pagination className="w-full">
          <Pagination.Summary>
            Страница {page} из {totalPages}
          </Pagination.Summary>
          <Pagination.Content>
            <Pagination.Item>
              <Pagination.Previous
                isDisabled={page === 1 || loading}
                onPress={() => setPage((prev) => Math.max(1, prev - 1))}
              >
                <Pagination.PreviousIcon />
                <span>Назад</span>
              </Pagination.Previous>
            </Pagination.Item>
            {renderPageNumbers().map((pageNumber) => (
              <Pagination.Item key={pageNumber}>
                <Pagination.Link
                  isActive={pageNumber === page}
                  onPress={() => setPage(pageNumber)}
                >
                  {pageNumber}
                </Pagination.Link>
              </Pagination.Item>
            ))}
            <Pagination.Item>
              <Pagination.Next
                isDisabled={page === totalPages || loading}
                onPress={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              >
                <span>Вперёд</span>
                <Pagination.NextIcon />
              </Pagination.Next>
            </Pagination.Item>
          </Pagination.Content>
        </Pagination>
      ) : null}

      <DictionaryFormDialog
        definition={definition}
        isOpen={formOpen}
        record={editingRecord}
        onOpenChange={setFormOpen}
        onSaved={reload}
      />

      <Modal isOpen={deletingRecord !== null} onOpenChange={(open) => !open && setDeletingRecord(null)}>
        <Modal.Backdrop>
          <Modal.Container>
            <Modal.Dialog className="sm:max-w-[420px]">
              <Modal.Header>
                <Modal.Heading>Удалить запись?</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <p className="text-muted text-sm">
                  Запись «{deletingRecord ? displayValue(columns[0], deletingRecord) : ''}» будет
                  помечена как удалённая. Физически данные не стираются, восстановление возможно.
                </p>
              </Modal.Body>
              <Modal.Footer>
                <Button variant="tertiary" onPress={() => setDeletingRecord(null)}>
                  Отмена
                </Button>
                <Button
                  isDisabled={saving || actionId !== null}
                  variant="primary"
                  onPress={() => void handleDelete()}
                >
                  {actionId !== null ? <Spinner color="current" size="sm" /> : null}
                  Удалить
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </WeightingPage>
  );
}
