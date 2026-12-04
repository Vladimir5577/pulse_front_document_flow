import { TruncatedTextTooltip } from '@/components/TruncatedTextTooltip';
import { cn } from '@/lib/utils';

import { documentDeadlineClassName, formatDocumentDeadline } from '../DocumentDetail/documentDetailUtils';
import { DocumentStatusChip } from '../DocumentDetail/DocumentStatusChip';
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

type DocumentDeadlineCellProps = {
  deadline?: string | null;
  /** Статус строки: у входящих — статус получателя, у исходящих — статус документа. */
  status?: string | null;
};

export function DocumentDeadlineCell({ deadline, status }: DocumentDeadlineCellProps) {
  return (
    <span className={cn('text-sm whitespace-nowrap', documentDeadlineClassName(deadline, status))}>
      {formatDocumentDeadline(deadline)}
    </span>
  );
}
