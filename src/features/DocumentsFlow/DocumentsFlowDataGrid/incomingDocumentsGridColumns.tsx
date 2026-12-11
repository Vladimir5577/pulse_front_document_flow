import type { DocumentsFlowPrototypeVariant } from '@/features/DocumentsFlow/DocumentsFlowRowPrototype';
import type { IncomingDocumentListItemDto } from '@/types/features/documentsFlow';

import {
  DocumentDeadlineCell,
  DocumentNameCell,
  DocumentOrganizationCell,
  DocumentStatusCell,
} from './DocumentsFlowDataGridCells';
import {
  compareDates,
  compareNumbers,
  compareStrings,
  formatDocumentDate,
} from './documentsFlowGridUtils';
import type { DocumentsFlowGridColumn } from './documentsFlowGridTypes';

function IncomingCompactMeta({ row }: { row: IncomingDocumentListItemDto }) {
  const doc = row.document;
  if (!doc) return null;

  const roleLabel = row.role === 'executor' ? 'Исполнитель' : 'Получатель';
  const author = doc.createdBy?.fullName;
  const organization = doc.organization?.name ?? doc.organization?.path;
  const description = doc.description?.trim();
  const metaParts = [roleLabel, author, organization].filter(Boolean);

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

export function buildIncomingDocumentsGridColumns(
  variant: DocumentsFlowPrototypeVariant = 'A',
): DocumentsFlowGridColumn<IncomingDocumentListItemDto>[] {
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
      sortFn: (a, b) => compareNumbers(a.document?.id ?? 0, b.document?.id ?? 0),
      cell: (row) => row.document?.id ?? '—',
    },
    {
      id: 'name',
      header: 'Название',
      isRowHeader: true,
      align: 'start',
      allowsSorting: true,
      minWidth: showInlineMeta ? 240 : 180,
      sortFn: (a, b) => compareStrings(a.document?.name, b.document?.name),
      cell: (row) => (
        <div className="flex min-w-0 flex-col">
          <DocumentNameCell
            name={row.document?.name}
            typeName={row.document?.documentType?.name}
          />
          {showInlineMeta ? <IncomingCompactMeta row={row} /> : null}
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
      sortFn: (a, b) =>
        compareStrings(a.document?.documentType?.name, b.document?.documentType?.name),
      cell: (row) => row.document?.documentType?.name ?? '—',
    },
    {
      id: 'status',
      header: 'Статус',
      align: 'start',
      allowsSorting: true,
      minWidth: 120,
      sortFn: (a, b) => compareStrings(a.recipientStatusLabel, b.recipientStatusLabel),
      cell: (row) => (
        <DocumentStatusCell
          status={row.recipientStatus}
          statusLabel={row.recipientStatusLabel}
        />
      ),
    },
    {
      id: 'organization',
      header: 'Организация',
      align: 'start',
      allowsSorting: true,
      minWidth: 180,
      visibility: { xl: true },
      sortFn: (a, b) =>
        compareStrings(
          a.document?.organization?.path ?? a.document?.organization?.name,
          b.document?.organization?.path ?? b.document?.organization?.name,
        ),
      cell: (row) => (
        <DocumentOrganizationCell
          organizationName={row.document?.organization?.name}
          organizationPath={row.document?.organization?.path}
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
      sortFn: (a, b) => compareDates(a.document?.deadline, b.document?.deadline),
      cell: (row) => (
        <DocumentDeadlineCell
          deadline={row.document?.deadline}
          status={row.recipientStatus ?? row.document?.status}
        />
      ),
    },
    {
      id: 'createdAt',
      header: 'Создан',
      align: 'center',
      allowsSorting: true,
      minWidth: 100,
      visibility: { sm: true },
      cellClassName: 'whitespace-nowrap',
      sortFn: (a, b) => compareDates(a.document?.createdAt, b.document?.createdAt),
      cell: (row) => formatDocumentDate(row.document?.createdAt),
    },
  ];
}

export const INCOMING_DOCUMENTS_GRID_COLUMNS: DocumentsFlowGridColumn<IncomingDocumentListItemDto>[] =
  buildIncomingDocumentsGridColumns('A');
