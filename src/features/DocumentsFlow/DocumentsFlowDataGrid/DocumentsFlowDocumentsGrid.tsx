'use client';

import {
  DataGrid,
  type DataGridColumn,
  type DataGridSelection,
  type DataGridSortDescriptor,
} from '@heroui-pro/react';
import { useMemo } from 'react';

import './documentsFlowDataGrid.css';

type DocumentsFlowDocumentsGridProps<T extends object> = {
  ariaLabel: string;
  columns: DataGridColumn<T>[];
  data: T[];
  disabledKeys?: Iterable<string | number>;
  getRowId: (item: T) => string | number;
  selectedRowKeys?: DataGridSelection;
  sortDescriptor?: DataGridSortDescriptor;
  onRowSelect?: (key: string | number) => void;
  onSortChange?: (descriptor: DataGridSortDescriptor) => void;
};

export function DocumentsFlowDocumentsGrid<T extends object>({
  ariaLabel,
  columns,
  data,
  disabledKeys,
  getRowId,
  selectedRowKeys,
  sortDescriptor,
  onRowSelect,
  onSortChange,
}: DocumentsFlowDocumentsGridProps<T>) {
  const gridStructureKey = useMemo(
    () =>
      columns
        .map((column, index) => String(column.id ?? column.header ?? index))
        .join('|'),
    [columns],
  );

  return (
    <DataGrid
      key={gridStructureKey}
      allowsColumnResize
      aria-label={ariaLabel}
      className="documents-flow-data-grid w-full min-w-0"
      columns={columns}
      contentClassName="w-full min-w-0"
      data={data}
      disabledKeys={disabledKeys}
      getRowId={getRowId}
      scrollContainerClassName="w-full min-w-0"
      selectionBehavior="replace"
      selectionMode={onRowSelect ? 'single' : 'none'}
      selectedKeys={selectedRowKeys}
      sortDescriptor={sortDescriptor}
      onRowAction={onRowSelect}
      onSortChange={onSortChange}
      onSelectionChange={(keys) => {
        if (!onRowSelect || keys === 'all') return;
        const key = [...keys][0];
        if (key != null) onRowSelect(key);
      }}
    />
  );
}
