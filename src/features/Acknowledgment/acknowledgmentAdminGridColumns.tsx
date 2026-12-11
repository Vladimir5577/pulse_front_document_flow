import { DocumentNameCell } from '@/features/DocumentsFlow/DocumentsFlowDataGrid/DocumentsFlowDataGridCells';
import {
  compareDates,
  compareNumbers,
  compareStrings,
  formatDocumentDate,
} from '@/features/DocumentsFlow/DocumentsFlowDataGrid/documentsFlowGridUtils';
import type { DocumentsFlowGridColumn } from '@/features/DocumentsFlow/DocumentsFlowDataGrid/documentsFlowGridTypes';
import type { DocumentsFlowPrototypeVariant } from '@/features/DocumentsFlow/DocumentsFlowRowPrototype';
import type { AckDocument } from '@/types/features/acknowledgment';

import {
  AcknowledgmentLifecycleChip,
  AcknowledgmentOverdueChip,
} from './AcknowledgmentStatusChip';
import { ackAudienceLabel, ackCoveragePercent } from './utils';

function CoverageCell({ document }: { document: AckDocument }) {
  const stats = document.stats;
  if (!stats || document.isDraft || !document.publishedAt) {
    return <span className="text-muted text-xs">—</span>;
  }

  const percent = ackCoveragePercent(stats.done, stats.total);

  return (
    <div className="min-w-[140px]">
      <p className="text-xs font-medium tabular-nums">
        {stats.done} из {stats.total}
      </p>
      <div className="bg-default mt-1 h-1.5 overflow-hidden rounded-full">
        <div className="bg-accent h-full rounded-full" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-muted mt-1 text-[11px]">
        {stats.disagreed > 0 ? `${stats.disagreed} не согласны · ` : ''}
        не отмечены {stats.pending}
      </p>
    </div>
  );
}

export function buildAckAdminGridColumns(
  variant: DocumentsFlowPrototypeVariant = 'A',
): DocumentsFlowGridColumn<AckDocument>[] {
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
      cell: (row) => row.id,
    },
    {
      id: 'name',
      header: 'Название',
      isRowHeader: true,
      align: 'start',
      allowsSorting: true,
      minWidth: 180,
      sortFn: (a, b) => compareStrings(a.title, b.title),
      cell: (row) => {
        if (variant !== 'C') {
          return (
            <div className="min-w-0">
              <DocumentNameCell emphasized name={row.title} typeName={row.category?.name} />
              <p className="text-muted truncate pl-6 text-xs">
                {ackAudienceLabel(row.audience)}
                {row.filesCount ? ` · ${row.filesCount} файл.` : ''}
              </p>
            </div>
          );
        }

        const stats = row.stats;
        const hasCoverage = Boolean(stats && !row.isDraft && row.publishedAt);
        const percent = hasCoverage && stats ? ackCoveragePercent(stats.done, stats.total) : null;
        const metaParts = [
          ackAudienceLabel(row.audience),
          row.filesCount ? `${row.filesCount} файл.` : null,
          hasCoverage && stats
            ? `Охват: ${stats.done}/${stats.total} (${percent}%)${stats.disagreed > 0 ? `, не согл. ${stats.disagreed}` : ''}`
            : null,
          row.description || null,
        ].filter(Boolean);

        return (
          <div className="min-w-0">
            <DocumentNameCell emphasized name={row.title} typeName={row.category?.name} />
            <p className="text-muted truncate pl-6 text-xs">{metaParts.join(' · ')}</p>
          </div>
        );
      },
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
      minWidth: 130,
      sortFn: (a, b) => compareStrings(a.publishedAt, b.publishedAt),
      cell: (row) => <AcknowledgmentLifecycleChip document={row} />,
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
      id: 'coverage',
      header: 'Охват',
      align: 'start',
      minWidth: 160,
      visibility: { xl: true },
      cell: (row) => <CoverageCell document={row} />,
    },
  ];
}

export const ACK_ADMIN_GRID_COLUMNS: DocumentsFlowGridColumn<AckDocument>[] = buildAckAdminGridColumns('A');
