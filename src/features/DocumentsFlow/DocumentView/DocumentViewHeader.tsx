'use client';

import { ArrowLeft, TriangleExclamation } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import type { DocumentListItemDto } from '@/types/features/documentsFlow';

import { DocumentStatusChip } from '../DocumentDetail/DocumentStatusChip';
import {
  formatDateTime,
  formatDocumentDeadline,
  isDocumentOverdue,
} from '../DocumentDetail/documentDetailUtils';
import { DocumentTypeIcon } from '../DocumentTypeIcon';

type DocumentViewHeaderProps = {
  backHref: string;
  backLabel: string;
  document: DocumentListItemDto;
  /** Кнопки действий справа от заголовка (например, «Опубликовать»). */
  actions?: ReactNode;
  /** Дополнительные чипы после статуса документа (например, «Ваш статус»). */
  extraChips?: ReactNode;
  /** Скрыть ссылку «Назад» — во всплывающей панели закрытие делает Sheet. */
  hideBack?: boolean;
  titleId?: string;
};

export function DocumentViewHeader({
  backHref,
  backLabel,
  document,
  actions,
  extraChips,
  hideBack = false,
  titleId,
}: DocumentViewHeaderProps) {
  const overdue = isDocumentOverdue(document.deadline, document.status);

  const metaParts = [
    document.documentType?.name,
    document.organization?.path ?? document.organization?.name,
    document.createdBy?.fullName,
    document.createdAt ? `создан ${formatDateTime(document.createdAt)}` : null,
  ].filter(Boolean);

  return (
    <Widget className="flex w-full flex-col gap-3 p-4">
      {hideBack ? null : (
        <div>
          <Link
            className="text-muted hover:text-foreground inline-flex items-center gap-1.5 text-sm transition-colors"
            href={backHref}
          >
            <ArrowLeft className="size-4" />
            {backLabel}
          </Link>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <h1
            className="text-foreground flex min-w-0 items-center gap-2 text-xl font-semibold"
            id={titleId}
          >
            <DocumentTypeIcon className="size-5" typeName={document.documentType?.name} />
            <span className="min-w-0 break-words">{document.name}</span>
          </h1>

          <div className="flex flex-wrap items-center gap-2">
            <DocumentStatusChip status={document.status} statusLabel={document.statusLabel} />
            {extraChips}
            {document.deadline ? (
              <Chip
                color={overdue ? 'danger' : 'default'}
                size="sm"
                variant="soft"
              >
                {overdue ? (
                  <TriangleExclamation aria-hidden className="size-3.5" />
                ) : null}
                Срок: {formatDocumentDeadline(document.deadline)}
                {overdue ? ' · просрочен' : ''}
              </Chip>
            ) : null}
          </div>

          {metaParts.length > 0 ? (
            <p className="text-muted text-sm">{metaParts.join(' · ')}</p>
          ) : null}
        </div>

        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
    </Widget>
  );
}
