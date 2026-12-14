'use client';

import {
  DataGrid,
  type DataGridColumn,
  type DataGridSelection,
  type DataGridSortDescriptor,
} from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useRef, type MouseEvent } from 'react';

import './documentsFlowDataGrid.css';

type DocumentsFlowDocumentsGridProps<T extends object> = {
  ariaLabel: string;
  columns: DataGridColumn<T>[];
  data: T[];
  disabledKeys?: Iterable<string | number>;
  getRowId: (item: T) => string | number;
  isRowInteractive?: (item: T) => boolean;
  selectedRowKeys?: DataGridSelection;
  sortDescriptor?: DataGridSortDescriptor;
  onRowContextMenu?: (item: T, event: MouseEvent<HTMLElement>) => void;
  onRowPointerEnter?: (
    item: T,
    rowElement: HTMLElement,
    pointer: { x: number; y: number },
  ) => void;
  onRowPointerLeave?: () => void;
  onRowSelect?: (key: string | number) => void;
  onSortChange?: (descriptor: DataGridSortDescriptor) => void;
};

export function DocumentsFlowDocumentsGrid<T extends object>({
  ariaLabel,
  columns,
  data,
  disabledKeys,
  getRowId,
  isRowInteractive,
  selectedRowKeys,
  sortDescriptor,
  onRowContextMenu,
  onRowPointerEnter,
  onRowPointerLeave,
  onRowSelect,
  onSortChange,
}: DocumentsFlowDocumentsGridProps<T>) {
  const activeRowKeyRef = useRef<string | null>(null);

  const gridStructureKey = useMemo(
    () =>
      columns
        .map((column, index) => String(column.id ?? column.header ?? index))
        .join('|'),
    [columns],
  );

  const rowMap = useMemo(() => {
    const map = new Map<string, T>();
    for (const item of data) {
      map.set(String(getRowId(item)), item);
    }
    return map;
  }, [data, getRowId]);

  const disabledKeySet = useMemo(() => {
    const set = new Set<string>();
    if (!disabledKeys) return set;
    for (const key of disabledKeys) {
      set.add(String(key));
    }
    return set;
  }, [disabledKeys]);

  useEffect(() => {
    activeRowKeyRef.current = null;
  }, [data]);

  const resolveInteractiveRow = useCallback(
    (
      target: EventTarget | null,
    ): { key: string; item: T; rowElement: HTMLElement; element: Element } | null => {
      const element =
        target instanceof Element
          ? target
          : target instanceof Node
            ? target.parentElement
            : null;
      if (!element) return null;
      if (element.closest('.table__column-resizer')) return null;

      const rowElement = element.closest('[role="row"][data-key]');
      if (!(rowElement instanceof HTMLElement)) return null;
      if (rowElement.closest('thead') || rowElement.querySelector('[role="columnheader"]')) {
        return null;
      }

      const key = rowElement.getAttribute('data-key');
      if (!key || disabledKeySet.has(key)) return null;

      const item = rowMap.get(key);
      if (!item) return null;
      if (isRowInteractive && !isRowInteractive(item)) return null;

      return { key, item, rowElement, element };
    },
    [disabledKeySet, isRowInteractive, rowMap],
  );

  const handleMouseOver = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (!onRowPointerEnter && !onRowPointerLeave) return;
      const resolved = resolveInteractiveRow(event.target);
      const hoverTriggerCell = resolved
        ? resolved.element.closest('.documents-flow-hover-preview-cell, [role="rowheader"]')
        : null;
      if (!resolved || !hoverTriggerCell || !resolved.rowElement.contains(hoverTriggerCell)) {
        if (activeRowKeyRef.current !== null) {
          activeRowKeyRef.current = null;
          onRowPointerLeave?.();
        }
        return;
      }

      if (activeRowKeyRef.current === resolved.key) return;
      activeRowKeyRef.current = resolved.key;
      onRowPointerEnter?.(resolved.item, resolved.rowElement, {
        x: event.clientX,
        y: event.clientY,
      });
    },
    [onRowPointerEnter, onRowPointerLeave, resolveInteractiveRow],
  );

  const handleMouseLeave = useCallback(() => {
    if (activeRowKeyRef.current !== null) {
      activeRowKeyRef.current = null;
    }
    onRowPointerLeave?.();
  }, [onRowPointerLeave]);

  const handleContextMenu = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (!onRowContextMenu) return;
      const resolved = resolveInteractiveRow(event.target);
      if (!resolved) return;

      event.preventDefault();
      event.stopPropagation();
      activeRowKeyRef.current = null;
      onRowPointerLeave?.();
      onRowContextMenu(resolved.item, event);
    },
    [onRowContextMenu, onRowPointerLeave, resolveInteractiveRow],
  );

  const handleSelectKey = useCallback(
    (key: string | number) => {
      activeRowKeyRef.current = null;
      onRowPointerLeave?.();
      onRowSelect?.(key);
    },
    [onRowPointerLeave, onRowSelect],
  );

  return (
    <div
      className="w-full min-w-0"
      onMouseOver={handleMouseOver}
      onMouseLeave={handleMouseLeave}
      onContextMenu={handleContextMenu}
    >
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
        onRowAction={onRowSelect ? handleSelectKey : undefined}
        onSortChange={onSortChange}
        onSelectionChange={(keys) => {
          if (!onRowSelect || keys === 'all') return;
          const key = [...keys][0];
          if (key != null) handleSelectKey(key);
        }}
      />
    </div>
  );
}
