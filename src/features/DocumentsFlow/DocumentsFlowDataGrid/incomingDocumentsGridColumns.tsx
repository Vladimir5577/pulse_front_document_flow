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

export const INCOMING_DOCUMENTS_GRID_COLUMNS: DocumentsFlowGridColumn<IncomingDocumentListItemDto>[] =
  [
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
      minWidth: 180,
      sortFn: (a, b) => compareStrings(a.document?.name, b.document?.name),
      cell: (row) => (
        <DocumentNameCell
          name={row.document?.name}
          typeName={row.document?.documentType?.name}
        />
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
      id: 'deadline',
      header: 'Срок',
      align: 'center',
      allowsSorting: true,
      minWidth: 110,
      cellClassName: 'whitespace-nowrap',
      sortFn: (a, b) => compareDates(a.document?.deadline, b.document?.deadline),
      cell: (row) => (
        <DocumentDeadlineCell
          deadline={row.document?.deadline}
          status={row.recipientStatus}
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
      id: 'creator',
      header: 'Создал',
      align: 'start',
      allowsSorting: true,
      minWidth: 150,
      visibility: { xl: true },
      sortFn: (a, b) =>
        compareStrings(a.document?.createdBy?.fullName, b.document?.createdBy?.fullName),
      cell: (row) => (
        <span className="min-w-0 truncate text-sm">
          {row.document?.createdBy?.fullName ?? '—'}
        </span>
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
