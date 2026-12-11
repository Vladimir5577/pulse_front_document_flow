'use client';

import { ChevronDown } from '@gravity-ui/icons';
import type { DataGridColumn, DataGridSortDescriptor } from '@heroui-pro/react';
import { useCallback, useMemo, useState, type MouseEvent } from 'react';

import { DocumentsFlowDocumentsGrid } from '@/features/DocumentsFlow/DocumentsFlowDataGrid/DocumentsFlowDocumentsGrid';
import { cn } from '@/lib/utils';
import type { AckDocument } from '@/types/features/acknowledgment';

const ACK_GROUP_ROW_PREFIX = 'cat-';

type AckDocumentGroup = {
  id: string;
  name: string;
  items: AckDocument[];
};

type AckGroupHeader = {
  kind: 'group';
  id: string;
  name: string;
};

type AckGroupedGridRow = AckGroupHeader | AckDocument;

function isAckGroupHeader(row: AckGroupedGridRow): row is AckGroupHeader {
  return 'kind' in row && row.kind === 'group';
}

// ponytail: groups the current page only; server-side category pages if one category spans pages
function groupAckDocumentsByCategory(docs: AckDocument[]): AckDocumentGroup[] {
  const order: Array<number | 'none'> = [];
  const byCategory = new Map<number | 'none', AckDocument[]>();

  for (const doc of docs) {
    const key = doc.category?.id ?? 'none';
    if (!byCategory.has(key)) {
      order.push(key);
      byCategory.set(key, []);
    }
    byCategory.get(key)!.push(doc);
  }

  order.sort((a, b) => {
    if (a === 'none') return 1;
    if (b === 'none') return -1;
    return (
      (byCategory.get(a)![0]?.category?.sort ?? 0) -
        (byCategory.get(b)![0]?.category?.sort ?? 0) || a - b
    );
  });

  return order.map((key) => {
    const items = byCategory.get(key)!;
    return {
      id: `${ACK_GROUP_ROW_PREFIX}${key}`,
      name: key === 'none' ? 'Без категории' : (items[0]?.category?.name ?? 'Без категории'),
      items,
    };
  });
}

function CategoryGroupHeader({
  name,
  isOpen,
  onToggle,
}: {
  name: string;
  isOpen: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="text-foreground flex w-full items-center gap-1.5 text-left text-sm font-semibold"
      aria-expanded={isOpen}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
    >
      <ChevronDown
        className={cn('size-4 shrink-0 transition-transform', !isOpen && '-rotate-90')}
        aria-hidden
      />
      {name}
    </button>
  );
}

type AcknowledgmentGroupedDocumentsGridProps = {
  ariaLabel: string;
  columns: DataGridColumn<AckDocument>[];
  documents: AckDocument[];
  selectedDocumentId: number | null;
  isRowInteractive?: (document: AckDocument) => boolean;
  onRowContextMenu?: (document: AckDocument, event: MouseEvent<HTMLElement>) => void;
  onRowPointerEnter?: (
    document: AckDocument,
    rowElement: HTMLElement,
    pointer: { x: number; y: number },
  ) => void;
  onRowPointerLeave?: () => void;
  onSelectDocument: (documentId: number) => void;
};

export function AcknowledgmentGroupedDocumentsGrid({
  ariaLabel,
  columns,
  documents,
  selectedDocumentId,
  isRowInteractive,
  onRowContextMenu,
  onRowPointerEnter,
  onRowPointerLeave,
  onSelectDocument,
}: AcknowledgmentGroupedDocumentsGridProps) {
  const [collapsedIds, setCollapsedIds] = useState<string[]>([]);
  const [sortDescriptor, setSortDescriptor] = useState<DataGridSortDescriptor>({
    column: '',
    direction: 'ascending',
  });

  const toggleCategory = useCallback((id: string) => {
    setCollapsedIds((prev) =>
      prev.includes(id) ? prev.filter((entry) => entry !== id) : [...prev, id],
    );
  }, []);

  const groups = useMemo(() => {
    const grouped = groupAckDocumentsByCategory(documents);
    const column = columns.find((entry) => entry.id === sortDescriptor.column);
    if (!column?.sortFn || !sortDescriptor.column) return grouped;
    const dir = sortDescriptor.direction === 'descending' ? -1 : 1;
    return grouped.map((group) => ({
      ...group,
      items: [...group.items].sort((a, b) => dir * column.sortFn!(a, b)),
    }));
  }, [columns, documents, sortDescriptor]);

  const rows = useMemo(
    () =>
      groups.flatMap((group) => {
        const header: AckGroupHeader = { kind: 'group', id: group.id, name: group.name };
        return collapsedIds.includes(group.id) ? [header] : [header, ...group.items];
      }),
    [collapsedIds, groups],
  );

  const groupedColumns = useMemo(
    () =>
      columns
        .filter((column) => column.id !== 'category')
        .map(({ accessorKey: _accessorKey, sortFn: _sortFn, ...column }) => ({
          ...column,
          cell: (row: AckGroupedGridRow) => {
            if (isAckGroupHeader(row)) {
              if (column.id !== 'name') return null;
              return (
                <CategoryGroupHeader
                  name={row.name}
                  isOpen={!collapsedIds.includes(row.id)}
                  onToggle={() => toggleCategory(row.id)}
                />
              );
            }
            return column.cell?.(row, column) ?? null;
          },
        })),
    [collapsedIds, columns, toggleCategory],
  );

  const selectedRowKeys = useMemo(() => {
    if (selectedDocumentId == null) return new Set<string | number>();
    return new Set([selectedDocumentId]);
  }, [selectedDocumentId]);

  const handleIsRowInteractive = useCallback(
    (row: AckGroupedGridRow) => {
      if (isAckGroupHeader(row)) return false;
      return isRowInteractive ? isRowInteractive(row) : true;
    },
    [isRowInteractive],
  );

  const handleRowContextMenu = useMemo(
    () =>
      onRowContextMenu
        ? (row: AckGroupedGridRow, event: MouseEvent<HTMLElement>) => {
          if (isAckGroupHeader(row)) return;
          onRowContextMenu(row, event);
        }
        : undefined,
    [onRowContextMenu],
  );

  const handleRowPointerEnter = useMemo(
    () =>
      onRowPointerEnter
        ? (row: AckGroupedGridRow, rowElement: HTMLElement, pointer: { x: number; y: number }) => {
          if (isAckGroupHeader(row)) return;
          onRowPointerEnter(row, rowElement, pointer);
        }
        : undefined,
    [onRowPointerEnter],
  );

  return (
    <DocumentsFlowDocumentsGrid
      ariaLabel={ariaLabel}
      columns={groupedColumns}
      data={rows}
      getRowId={(row) => row.id}
      isRowInteractive={handleIsRowInteractive}
      selectedRowKeys={selectedRowKeys}
      sortDescriptor={sortDescriptor}
      onRowContextMenu={handleRowContextMenu}
      onRowPointerEnter={handleRowPointerEnter}
      onRowPointerLeave={onRowPointerLeave}
      onSortChange={setSortDescriptor}
      onRowSelect={(key) => {
        const id = String(key);
        if (id.startsWith(ACK_GROUP_ROW_PREFIX)) {
          toggleCategory(id);
          return;
        }
        const docId = Number(key);
        if (Number.isFinite(docId)) onSelectDocument(docId);
      }}
    />
  );
}
