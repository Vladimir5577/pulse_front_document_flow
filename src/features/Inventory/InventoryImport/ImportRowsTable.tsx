'use client';

import { FileText } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Chip, Label, ListBox, Select, Spinner, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useCallback } from 'react';

import { OrgUserPicker } from '@/components/OrgUserPicker';
import { Pagination } from '@/components/Pagination';
import { TableCommon } from '@/components/TableCommon';
import { DEFAULT_PAGE } from '@/config';
import { NomenclaturePicker } from '@/features/Inventory/InventoryDocuments/NomenclaturePicker';
import {
  selectInventoryImport,
  setInventoryImportQuery,
} from '@/redux/inventory/inventoryImportSlice';
import {
  fetchInventoryImportBatch,
  remapInventoryImportRow,
} from '@/redux/inventory/inventoryImportThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  InventoryImportRow,
  InventoryImportRowStatusValue,
} from '@/types/features/inventory';

const ROW_STATUS_CHOICES: readonly {
  value: InventoryImportRowStatusValue | '';
  label: string;
}[] = [
  { value: '', label: 'Все' },
  { value: 'ready', label: 'Готовы' },
  { value: 'unmatched', label: 'Не сопоставлены' },
  { value: 'rejected', label: 'Отклонены' },
  { value: 'applied', label: 'Применены' },
];

const ROW_STATUS_CHIP_COLORS: Record<
  InventoryImportRowStatusValue,
  'default' | 'success' | 'warning' | 'danger'
> = {
  ready: 'success',
  unmatched: 'warning',
  rejected: 'danger',
  applied: 'default',
};

const TABLE_COLUMNS = [
  { id: 'rowNo', name: '№', className: 'w-[50px]' },
  { id: 'type', name: 'Тип строки', className: 'w-[110px]' },
  { id: 'raw', name: 'Как в файле', className: 'min-w-[200px] w-[22%]' },
  { id: 'quantity', name: 'Кол-во', className: 'w-[80px]' },
  { id: 'matched', name: 'Сопоставлено', className: 'min-w-[180px] w-[20%]' },
  { id: 'problem', name: 'Проблема', className: 'w-[16%]' },
  { id: 'actions', name: 'Действия', className: 'min-w-[220px] w-[22%]' },
] as const;

/** Строки staging с инлайн-маппингом: выбор номенклатуры/сотрудника сразу шлёт PATCH. */
export function ImportRowsTable() {
  const dispatch = useAppDispatch();
  const { batch, rows, pagination, statusFilter, page, loading } =
    useAppSelector(selectInventoryImport);

  // В ОСВ (`stock_sheet`) сотрудников нет — пикер ФИО показываем только для ведомости по сотрудникам.
  const isEmployeeSheet = batch?.format?.value === 'employee_sheet';

  const totalPages = pagination?.total_pages ?? 1;
  const currentPage = pagination?.current_page ?? page;
  const totalItems = pagination?.total_items ?? 0;
  const itemsPerPage = pagination?.items_per_page ?? 10;

  const handleStatusFilterChange = useCallback(
    (next: Key | null) => {
      const value = (next ? String(next) : '') as InventoryImportRowStatusValue | '';
      dispatch(setInventoryImportQuery({ statusFilter: value, page: DEFAULT_PAGE }));
      void dispatch(fetchInventoryImportBatch({ statusFilter: value, page: DEFAULT_PAGE }));
    },
    [dispatch],
  );

  const handlePageChange = useCallback(
    (nextPage: number) => {
      dispatch(setInventoryImportQuery({ page: nextPage }));
      void dispatch(fetchInventoryImportBatch({ page: nextPage }));
    },
    [dispatch],
  );

  const handleNomenclatureRemap = useCallback(
    (row: InventoryImportRow, nomenclatureId: number) => {
      void dispatch(remapInventoryImportRow(row.id, { nomenclature_id: nomenclatureId })).catch(
        () => {
          // Ошибка уже показана toast-ом (inventoryErrorMessage) — строка останется как была.
        },
      );
    },
    [dispatch],
  );

  const handleUserRemap = useCallback(
    (row: InventoryImportRow, userId: number) => {
      void dispatch(remapInventoryImportRow(row.id, { user_id: userId })).catch(() => {
        // Ошибка уже показана toast-ом (inventoryErrorMessage).
      });
    },
    [dispatch],
  );

  const renderActions = (row: InventoryImportRow) => {
    // Применённые строки уже в документе и заморожены — маппинг скрываем.
    // Готовым маппинг не нужен: они попадут в черновик при apply.
    if (row.status.value !== 'unmatched' && row.status.value !== 'rejected') {
      return <span className="text-muted text-sm">—</span>;
    }

    return (
      <div className="flex min-w-[220px] flex-col gap-2">
        <NomenclaturePicker
          selected={row.matched_nomenclature}
          onSelect={(nomenclature) => {
            // Сброс выбора не отправляем: пустой PATCH ничего не меняет, а снять
            // сопоставление через API нельзя — только заменить на другое.
            if (nomenclature !== null) {
              handleNomenclatureRemap(row, nomenclature.id);
            }
          }}
        />
        {isEmployeeSheet ? (
          <OrgUserPicker
            isCompact
            mode="user"
            value={
              row.matched_user !== null
                ? { id: row.matched_user.id, name: row.matched_user.fullName }
                : null
            }
            onChange={(value) => {
              if (value !== null) {
                handleUserRemap(row, value.id);
              }
            }}
          />
        ) : null}
      </div>
    );
  };

  const renderTableBody = () => {
    if (loading && rows.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    if (!loading && rows.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <FileText className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>
              {statusFilter !== '' ? 'Строк с таким статусом нет' : 'Строк пока нет'}
            </EmptyState.Title>
            <EmptyState.Description>
              {statusFilter !== ''
                ? 'Попробуйте выбрать другой статус.'
                : 'Строки появятся после разбора загруженного файла.'}
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <TableCommon ariaLabel="Строки импорта" contentClassName="min-w-[1100px]">
        <Table.Header columns={[...TABLE_COLUMNS]}>
          {(column) => (
            <Table.Column isRowHeader={column.id === 'raw'} className={column.className}>
              {column.name}
            </Table.Column>
          )}
        </Table.Header>
        <Table.Body>
          {rows.map((row, index) => (
            <Table.Row
              key={row.id}
              id={String(row.id)}
              className={index === rows.length - 1 ? '[&_td]:border-b-0' : ''}
            >
              <Table.Cell className="align-top">
                <span className="text-muted text-sm tabular-nums">{row.row_no ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm">{row.row_type?.label ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{row.raw_name ?? '—'}</span>
                  {row.raw_fio !== null ? (
                    <span className="text-muted text-xs">{row.raw_fio}</span>
                  ) : null}
                  {row.raw_subdivision !== null ? (
                    <span className="text-muted text-xs">{row.raw_subdivision}</span>
                  ) : null}
                </div>
              </Table.Cell>
              <Table.Cell className="align-top">
                {/* Decimal строкой — показываем как есть, не приводя к number. */}
                <span className="text-sm font-medium">{row.quantity ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <div className="flex flex-col">
                  <span className="text-sm">{row.matched_nomenclature?.name ?? '—'}</span>
                  {row.matched_user !== null ? (
                    <span className="text-muted text-xs">{row.matched_user.fullName}</span>
                  ) : null}
                  <div className="mt-1">
                    <Chip
                      color={ROW_STATUS_CHIP_COLORS[row.status.value]}
                      size="sm"
                      variant="soft"
                    >
                      {row.status.label}
                    </Chip>
                  </div>
                </div>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm">{row.problem ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">{renderActions(row)}</Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </TableCommon>
    );
  };

  return (
    <Widget className="w-full">
      <Widget.Header className="flex h-auto flex-col gap-4 py-3">
        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-base font-semibold">Строки файла</p>
          <Select
            aria-label="Статус строки"
            className="w-full sm:max-w-[240px]"
            placeholder="Все"
            value={statusFilter || null}
            onChange={handleStatusFilterChange}
          >
            <Label>Статус</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {ROW_STATUS_CHOICES.map((choice) => (
                  <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                    {choice.label}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </div>
      </Widget.Header>

      <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
        {renderTableBody()}
      </Widget.Content>

      {totalPages > 1 ? (
        <Widget.Footer>
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems}
            itemsPerPage={itemsPerPage}
            isLoading={loading}
            onPageChange={handlePageChange}
          />
        </Widget.Footer>
      ) : null}
    </Widget>
  );
}
