import type { DocumentListItemDto } from '@/types/features/documentsFlow';

import {
  DocumentDeadlineCell,
  DocumentNameCell,
  DocumentStatusCell,
} from './DocumentsFlowDataGridCells';
import {
  compareBooleans,
  compareDates,
  compareNumbers,
  compareStrings,
  formatDocumentDate,
} from './documentsFlowGridUtils';
import type { DocumentsFlowGridColumn } from './documentsFlowGridTypes';

export const OUTGOING_DOCUMENTS_GRID_COLUMNS: DocumentsFlowGridColumn<DocumentListItemDto>[] = [
  {
    id: 'id',
    header: 'ID',
    align: 'center',
    allowsSorting: true,
    minWidth: 72,
    maxWidth: 96,
    visibility: { md: true },
    sortFn: (a, b) => compareNumbers(a.id, b.id),
    cell: (row) => <span className="text-muted text-sm">{row.id}</span>,
  },
  {
    id: 'name',
    header: 'Название',
    isRowHeader: true,
    align: 'start',
    allowsSorting: true,
    minWidth: 180,
    sortFn: (a, b) => compareStrings(a.name, b.name),
    cell: (row) => (
      <DocumentNameCell emphasized name={row.name} typeName={row.documentType?.name} />
    ),
  },
  {
    id: 'type',
    header: 'Тип',
    align: 'center',
    allowsSorting: true,
    minWidth: 120,
    visibility: { lg: true },
    sortFn: (a, b) => compareStrings(a.documentType?.name, b.documentType?.name),
    cell: (row) => <span className="text-foreground text-sm">{row.documentType?.name ?? '—'}</span>,
  },
  {
    id: 'status',
    header: 'Статус',
    align: 'start',
    allowsSorting: true,
    minWidth: 120,
    sortFn: (a, b) => compareStrings(a.statusLabel, b.statusLabel),
    cell: (row) => <DocumentStatusCell status={row.status} statusLabel={row.statusLabel} />,
  },
  {
    id: 'published',
    header: 'Опубликован',
    align: 'center',
    allowsSorting: true,
    minWidth: 100,
    visibility: { sm: true },
    sortFn: (a, b) => compareBooleans(a.isPublished, b.isPublished),
    cell: (row) => (
      <span className="text-foreground text-sm">{row.isPublished ? 'Да' : 'Нет'}</span>
    ),
  },
  {
    id: 'deadline',
    header: 'Срок выполнения',
    align: 'center',
    allowsSorting: true,
    minWidth: 148,
    visibility: { sm: true },
    cellClassName: 'whitespace-nowrap',
    sortFn: (a, b) => compareDates(a.deadline, b.deadline),
    cell: (row) => <DocumentDeadlineCell deadline={row.deadline} status={row.status} />,
  },
  {
    id: 'createdAt',
    header: 'Создан',
    align: 'center',
    allowsSorting: true,
    minWidth: 100,
    visibility: { sm: true },
    cellClassName: 'whitespace-nowrap',
    sortFn: (a, b) => compareDates(a.createdAt, b.createdAt),
    cell: (row) => <span className="text-muted text-sm">{formatDocumentDate(row.createdAt)}</span>,
  },
];
