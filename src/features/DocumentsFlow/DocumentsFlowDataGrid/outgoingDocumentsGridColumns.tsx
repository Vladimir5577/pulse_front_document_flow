import type { DocumentsFlowPrototypeVariant } from '@/features/DocumentsFlow/DocumentsFlowRowPrototype';
import type { DocumentListItemDto } from '@/types/features/documentsFlow';

import {
  DocumentDeadlineCell,
  DocumentNameCell,
  DocumentStatusCell,
} from './DocumentsFlowDataGridCells';
import {
  compareDates,
  compareNumbers,
  compareStrings,
  formatDocumentDate,
} from './documentsFlowGridUtils';
import type { DocumentsFlowGridColumn } from './documentsFlowGridTypes';

function OutgoingCompactMeta({ row }: { row: DocumentListItemDto }) {
  const organization = row.organization?.name ?? row.organization?.path;
  const author = row.createdBy?.fullName;
  const description = row.description?.trim();
  const metaParts = [organization, author].filter(Boolean);

  if (metaParts.length === 0 && !description) return null;

  return (
    <div className="text-muted mt-0.5 flex min-w-0 flex-col gap-0.5 pl-6 text-xs">
      {metaParts.length > 0 ? (
        <span className="truncate">{metaParts.join(' · ')}</span>
      ) : null}
      {description ? (
        <span className="line-clamp-1 break-words opacity-85">{description}</span>
      ) : null}
    </div>
  );
}

export function buildOutgoingDocumentsGridColumns(
  variant: DocumentsFlowPrototypeVariant = 'A',
): DocumentsFlowGridColumn<DocumentListItemDto>[] {
  const showInlineMeta = variant === 'C';

  return [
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
      minWidth: showInlineMeta ? 240 : 180,
      sortFn: (a, b) => compareStrings(a.name, b.name),
      cell: (row) => (
        <div className="flex min-w-0 flex-col">
          <DocumentNameCell emphasized name={row.name} typeName={row.documentType?.name} />
          {showInlineMeta ? <OutgoingCompactMeta row={row} /> : null}
        </div>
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
      cell: (row) => (
        <DocumentStatusCell
          status={!row.isPublished ? 'DRAFT' : row.status}
          statusLabel={
            !row.isPublished
              ? row.status === 'DRAFT'
                ? (row.statusLabel ?? 'Черновик')
                : 'Не отправлен'
              : row.statusLabel
          }
        />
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
}

export const OUTGOING_DOCUMENTS_GRID_COLUMNS: DocumentsFlowGridColumn<DocumentListItemDto>[] =
  buildOutgoingDocumentsGridColumns('A');
