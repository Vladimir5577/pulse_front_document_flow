import { DocumentNameCell } from '@/features/DocumentsFlow/DocumentsFlowDataGrid/DocumentsFlowDataGridCells';
import {
  compareDates,
  compareNumbers,
  compareStrings,
  formatDocumentDate,
} from '@/features/DocumentsFlow/DocumentsFlowDataGrid/documentsFlowGridUtils';
import type { DocumentsFlowGridColumn } from '@/features/DocumentsFlow/DocumentsFlowDataGrid/documentsFlowGridTypes';
import type { AckDocument } from '@/types/features/acknowledgment';

import {
  AcknowledgmentOverdueChip,
  AcknowledgmentStatusChip,
} from './AcknowledgmentStatusChip';

export const ACK_INBOX_GRID_COLUMNS: DocumentsFlowGridColumn<AckDocument>[] = [
  {
    id: 'id',
    header: 'ID',
    align: 'center',
    allowsSorting: true,
    minWidth: 72,
    maxWidth: 96,
    visibility: { md: true },
    sortFn: (a, b) => compareNumbers(a.id, b.id),
    cell: (row) => row.id,
  },
  {
    id: 'name',
    header: 'Название',
    isRowHeader: true,
    align: 'start',
    allowsSorting: true,
    minWidth: 180,
    cellClassName: 'documents-flow-hover-preview-cell',
    sortFn: (a, b) => compareStrings(a.title, b.title),
    cell: (row) => <DocumentNameCell name={row.title} typeName={row.category?.name} />,
  },
  {
    id: 'category',
    header: 'Категория',
    align: 'start',
    allowsSorting: true,
    minWidth: 120,
    visibility: { lg: true },
    sortFn: (a, b) => compareStrings(a.category?.name, b.category?.name),
    cell: (row) => row.category?.name ?? '—',
  },
  {
    id: 'status',
    header: 'Статус',
    align: 'start',
    allowsSorting: true,
    minWidth: 220,
    cellClassName: 'min-w-0',
    sortFn: (a, b) => compareStrings(a.myStatusLabel ?? a.myStatus, b.myStatusLabel ?? b.myStatus),
    cell: (row) => <AcknowledgmentStatusChip status={row.myStatus} label={row.myStatusLabel} />,
  },
  {
    id: 'deadline',
    header: 'Срок',
    align: 'start',
    allowsSorting: true,
    minWidth: 120,
    visibility: { sm: true },
    cellClassName: 'whitespace-nowrap',
    sortFn: (a, b) => compareDates(a.deadline, b.deadline),
    cell: (row) => (
      <div className="flex flex-col items-start gap-1">
        <span className={row.isOverdue ? 'text-danger font-medium' : undefined}>
          {row.deadline ? formatDocumentDate(row.deadline) : 'без срока'}
        </span>
        {row.isOverdue ? <AcknowledgmentOverdueChip /> : null}
      </div>
    ),
  },
  {
    id: 'publishedAt',
    header: 'Опубликован',
    align: 'center',
    allowsSorting: true,
    minWidth: 110,
    visibility: { xl: true },
    cellClassName: 'whitespace-nowrap',
    sortFn: (a, b) => compareDates(a.publishedAt, b.publishedAt),
    cell: (row) => formatDocumentDate(row.publishedAt),
  },
];
