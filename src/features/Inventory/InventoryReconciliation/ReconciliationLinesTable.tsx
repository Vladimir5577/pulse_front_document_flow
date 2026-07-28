'use client';

import { FileText } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Input, Label, ListBox, Select, Spinner, Table, TextField } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useCallback, useEffect, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { TableCommon } from '@/components/TableCommon';
import { DEFAULT_PAGE } from '@/config';
import { NomenclaturePicker } from '@/features/Inventory/InventoryDocuments/NomenclaturePicker';
import { selectInventoryReconciliation } from '@/redux/inventory/inventoryReconciliationSlice';
import {
  fetchInventoryReconciliation,
  updateInventoryReconciliationLine,
} from '@/redux/inventory/inventoryReconciliationThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  InventoryComparisonStatusValue,
  InventoryReconciliationLine,
  InventoryReconciliationLineInput,
  InventoryResolutionStatusValue,
} from '@/types/features/inventory';

const COMPARISON_FILTERS: readonly { value: InventoryComparisonStatusValue | ''; label: string }[] =
  [
    { value: '', label: 'Все' },
    { value: 'ok', label: 'Совпадает' },
    { value: 'qty_mismatch', label: 'Расхождение' },
    { value: 'missing_in_system', label: 'Нет в системе' },
    { value: 'missing_in_1c', label: 'Нет в 1С' },
  ];

const RESOLUTION_CHOICES: readonly { value: InventoryResolutionStatusValue; label: string }[] = [
  { value: 'none', label: 'Не обработано' },
  { value: 'to_clarify', label: 'Требует уточнения' },
  { value: 'explained', label: 'Объяснено' },
];

const COMPARISON_CHIP_COLORS: Record<
  InventoryComparisonStatusValue,
  'success' | 'warning' | 'danger'
> = {
  ok: 'success',
  qty_mismatch: 'warning',
  missing_in_system: 'danger',
  missing_in_1c: 'danger',
};

const TABLE_COLUMNS = [
  { id: 'raw', name: 'Как в файле', className: 'min-w-[180px] w-[18%]' },
  { id: 'nomenclature', name: 'Номенклатура', className: 'min-w-[220px] w-[20%]' },
  { id: 'qty1c', name: 'Кол-во 1С', className: 'w-[8%]' },
  { id: 'qtySystem', name: 'Кол-во в системе', className: 'w-[9%]' },
  { id: 'diff', name: 'Разница', className: 'w-[8%]' },
  { id: 'comparison', name: 'Статус сравнения', className: 'w-[11%]' },
  { id: 'resolution', name: 'Решение', className: 'min-w-[150px] w-[12%]' },
  { id: 'note', name: 'Примечание', className: 'min-w-[180px] w-[14%]' },
] as const;

/**
 * Раскраска строки: расхождения — предупреждающе, отсутствующие — заметно;
 * объяснённые приглушаем — с ними уже разобрались.
 */
function rowClassName(line: InventoryReconciliationLine): string {
  const classes: string[] = [];
  const comparison = line.comparison_status?.value;
  if (comparison === 'qty_mismatch') {
    classes.push('bg-warning/10');
  } else if (comparison === 'missing_in_system' || comparison === 'missing_in_1c') {
    classes.push('bg-danger/10');
  }
  if (line.resolution_status.value === 'explained') {
    classes.push('opacity-60');
  }
  return classes.join(' ');
}

/** Количество из файла могло не разобраться — это «—», а не молчаливый ноль. */
function formatQty(qty: string | null): string {
  return qty === null ? '—' : qty;
}

/**
 * Разница только для показа: decimal приходит строкой, приводим к number здесь,
 * исходные значения в сторе не переписываем.
 */
function formatDiff(line: InventoryReconciliationLine): { text: string; isMismatch: boolean } | null {
  if (line.qty_1c === null || line.qty_system === null) {
    return null;
  }
  // Округление — защита от артефактов плавающей точки вида 0.30000000000000004.
  const diff = Math.round((Number(line.qty_1c) - Number(line.qty_system)) * 1000) / 1000;
  return { text: diff > 0 ? `+${diff}` : String(diff), isMismatch: diff !== 0 };
}

type NoteEditorProps = {
  note: string | null;
  disabled: boolean;
  onSave: (note: string | null) => void;
};

/** Примечание строки: локальный черновик, сохранение по blur, если текст изменился. */
function NoteEditor({ note, disabled, onSave }: NoteEditorProps) {
  const [draft, setDraft] = useState(note ?? '');

  useEffect(() => {
    setDraft(note ?? '');
  }, [note]);

  const handleBlur = () => {
    const trimmed = draft.trim();
    if (trimmed === (note ?? '').trim()) {
      return;
    }
    onSave(trimmed === '' ? null : trimmed);
  };

  return (
    <TextField className="w-full" name="line-note">
      <Input
        aria-label="Примечание к строке"
        disabled={disabled}
        placeholder="Примечание…"
        value={draft}
        variant="secondary"
        onBlur={handleBlur}
        onChange={(event) => setDraft(event.target.value)}
      />
    </TextField>
  );
}

export function ReconciliationLinesTable() {
  const dispatch = useAppDispatch();
  const { current } = useAppSelector(selectInventoryReconciliation);
  const { reconciliation, lines, pagination, filters, loading, savingLineIds } = current;

  const reconciliationId = reconciliation?.id ?? null;

  const applyFilters = useCallback(
    (next: Partial<typeof filters>) => {
      if (reconciliationId === null) return;
      void dispatch(
        fetchInventoryReconciliation(reconciliationId, { filters: next, page: DEFAULT_PAGE }),
      );
    },
    [dispatch, reconciliationId],
  );

  const handlePageChange = useCallback(
    (nextPage: number) => {
      if (reconciliationId === null) return;
      void dispatch(fetchInventoryReconciliation(reconciliationId, { page: nextPage }));
    },
    [dispatch, reconciliationId],
  );

  const saveLine = useCallback(
    (lineId: number, input: InventoryReconciliationLineInput) => {
      if (reconciliationId === null) return;
      void dispatch(updateInventoryReconciliationLine(reconciliationId, lineId, input));
    },
    [dispatch, reconciliationId],
  );

  if (reconciliationId === null) {
    return null;
  }

  const totalPages = pagination?.total_pages ?? 1;
  const currentPage = pagination?.current_page ?? current.page;
  const totalItems = pagination?.total_items ?? 0;
  const itemsPerPage = pagination?.items_per_page ?? 50;
  const hasFilters = filters.comparisonStatus !== '' || filters.resolutionStatus !== '';

  const renderBody = () => {
    if (loading && lines.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    if (!loading && lines.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <FileText className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>
              {hasFilters ? 'По выбранным фильтрам строк нет' : 'Строк нет'}
            </EmptyState.Title>
            <EmptyState.Description>
              {hasFilters
                ? 'Попробуйте выбрать другой статус сравнения или решения.'
                : 'В сверке нет строк — проверьте файл ОСВ.'}
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <TableCommon ariaLabel="Строки сверки с 1С" contentClassName="min-w-[1200px]">
        <Table.Header columns={[...TABLE_COLUMNS]}>
          {(column) => (
            <Table.Column isRowHeader={column.id === 'raw'} className={column.className}>
              {column.name}
            </Table.Column>
          )}
        </Table.Header>
        <Table.Body>
          {lines.map((line, index) => {
            const saving = savingLineIds.includes(line.id);
            const diff = formatDiff(line);
            return (
              <Table.Row
                key={line.id}
                id={String(line.id)}
                className={[
                  rowClassName(line),
                  index === lines.length - 1 ? '[&_td]:border-b-0' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <Table.Cell className="align-top">
                  <span className="text-sm font-medium">{line.raw_name ?? '—'}</span>
                  {line.raw_subdivision ? (
                    <span className="text-muted block text-xs">{line.raw_subdivision}</span>
                  ) : null}
                </Table.Cell>
                <Table.Cell className="align-top">
                  {line.nomenclature ? (
                    <>
                      <span className="text-sm">{line.nomenclature.name}</span>
                      <span className="text-muted block text-xs">
                        {line.nomenclature.unit.label}
                        {line.nomenclature.is_consumable ? ' · расходник' : ''}
                      </span>
                    </>
                  ) : (
                    // Парсер не сопоставил позицию — даём выбрать вручную.
                    <NomenclaturePicker
                      disabled={saving}
                      selected={null}
                      onSelect={(nomenclature) => {
                        if (nomenclature) {
                          saveLine(line.id, { nomenclature_id: nomenclature.id });
                        }
                      }}
                    />
                  )}
                </Table.Cell>
                <Table.Cell className="align-top">
                  <span
                    className="text-sm tabular-nums"
                    title={line.qty_1c === null ? 'В файле не разобралось количество' : undefined}
                  >
                    {formatQty(line.qty_1c)}
                  </span>
                </Table.Cell>
                <Table.Cell className="align-top">
                  <span className="text-sm tabular-nums">{formatQty(line.qty_system)}</span>
                </Table.Cell>
                <Table.Cell className="align-top">
                  {diff ? (
                    <span
                      className={`text-sm font-medium tabular-nums ${diff.isMismatch ? 'text-danger' : 'text-muted'}`}
                    >
                      {diff.text}
                    </span>
                  ) : (
                    <span className="text-muted text-sm">—</span>
                  )}
                </Table.Cell>
                <Table.Cell className="align-top">
                  {line.comparison_status ? (
                    <Chip
                      color={COMPARISON_CHIP_COLORS[line.comparison_status.value]}
                      size="sm"
                      variant="soft"
                    >
                      {line.comparison_status.label}
                    </Chip>
                  ) : (
                    <span className="text-muted text-sm">—</span>
                  )}
                </Table.Cell>
                <Table.Cell className="align-top">
                  <Select
                    aria-label="Решение по строке"
                    className="w-full min-w-[140px]"
                    isDisabled={saving}
                    value={line.resolution_status.value}
                    onChange={(key: Key | null) => {
                      if (key !== null) {
                        saveLine(line.id, {
                          resolution_status: String(key) as InventoryResolutionStatusValue,
                        });
                      }
                    }}
                  >
                    <Select.Trigger>
                      <Select.Value />
                      <Select.Indicator />
                    </Select.Trigger>
                    <Select.Popover>
                      <ListBox>
                        {RESOLUTION_CHOICES.map((choice) => (
                          <ListBox.Item
                            key={choice.value}
                            id={choice.value}
                            textValue={choice.label}
                          >
                            {choice.label}
                            <ListBox.ItemIndicator />
                          </ListBox.Item>
                        ))}
                      </ListBox>
                    </Select.Popover>
                  </Select>
                </Table.Cell>
                <Table.Cell className="align-top">
                  <NoteEditor
                    disabled={saving}
                    note={line.note}
                    onSave={(note) => saveLine(line.id, { note })}
                  />
                </Table.Cell>
              </Table.Row>
            );
          })}
        </Table.Body>
      </TableCommon>
    );
  };

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Label className="text-muted mr-1 text-xs">Сравнение:</Label>
        {COMPARISON_FILTERS.map((filter) => (
          <Button
            key={filter.value || 'all'}
            size="sm"
            variant={filters.comparisonStatus === filter.value ? 'primary' : 'ghost'}
            onPress={() => applyFilters({ comparisonStatus: filter.value })}
          >
            {filter.label}
          </Button>
        ))}

        <Select
          aria-label="Фильтр по решению"
          className="ml-auto w-full sm:w-[220px]"
          value={filters.resolutionStatus}
          onChange={(key: Key | null) =>
            applyFilters({
              resolutionStatus: (key ? String(key) : '') as InventoryResolutionStatusValue | '',
            })
          }
        >
          <Label>Решение</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item id="" textValue="Все решения">
                Все решения
                <ListBox.ItemIndicator />
              </ListBox.Item>
              {RESOLUTION_CHOICES.map((choice) => (
                <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                  {choice.label}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      </div>

      {renderBody()}

      {totalPages > 1 ? (
        <Pagination
          currentPage={currentPage}
          itemsPerPage={itemsPerPage}
          isLoading={loading}
          totalItems={totalItems}
          totalPages={totalPages}
          onPageChange={handlePageChange}
        />
      ) : null}
    </div>
  );
}
