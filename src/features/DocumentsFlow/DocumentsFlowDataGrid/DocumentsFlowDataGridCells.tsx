import { TriangleExclamation } from '@gravity-ui/icons';

import { TruncatedTextTooltip } from '@/components/TruncatedTextTooltip';

import { DocumentStatusChip } from '../DocumentDetail/DocumentStatusChip';
import {
  formatDocumentDeadline,
  isDocumentOverdue,
} from '../DocumentDetail/documentDetailUtils';
import { DocumentTypeIcon } from '../DocumentTypeIcon';

type DocumentNameCellProps = {
  name?: string | null;
  typeName?: string | null;
  emphasized?: boolean;
};

export function DocumentNameCell({ name, typeName, emphasized = false }: DocumentNameCellProps) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <span className="flex w-4 shrink-0 justify-center pt-0.5">
        {typeName ? <DocumentTypeIcon typeName={typeName} /> : null}
      </span>
      <span
        className={
          emphasized
            ? 'text-foreground min-w-0 truncate text-sm font-medium'
            : 'min-w-0 truncate'
        }
      >
        {name ?? '—'}
      </span>
    </div>
  );
}

type DocumentStatusCellProps = {
  status?: string | null;
  statusLabel?: string | null;
};

export function DocumentStatusCell({ status, statusLabel }: DocumentStatusCellProps) {
  return (
    <div className="flex justify-start">
      <DocumentStatusChip status={status} statusLabel={statusLabel} />
    </div>
  );
}

type DocumentDeadlineCellProps = {
  deadline?: string | null;
  status?: string | null;
};

export function DocumentDeadlineCell({ deadline, status }: DocumentDeadlineCellProps) {
  if (!deadline) {
    return <span className="text-muted text-sm">—</span>;
  }

  if (isDocumentOverdue(deadline, status)) {
    return (
      <span
        className="text-danger inline-flex items-center gap-1 text-sm font-medium"
        title="Срок выполнения истёк"
      >
        <TriangleExclamation className="size-3.5 shrink-0" />
        {formatDocumentDeadline(deadline)}
      </span>
    );
  }

  return <span className="text-foreground text-sm">{formatDocumentDeadline(deadline)}</span>;
}

type DocumentOrganizationCellProps = {
  organizationPath?: string | null;
  organizationName?: string | null;
};

export function DocumentOrganizationCell({
  organizationPath,
  organizationName,
}: DocumentOrganizationCellProps) {
  return <TruncatedTextTooltip text={organizationPath ?? organizationName} />;
}
