'use client';

import { ArrowUpRightFromSquare, Copy } from '@gravity-ui/icons';
import { Button, Chip, Modal, Separator, Spinner } from '@heroui/react';

import {
  getDocumentStatusChipClassName,
  resolveDocumentStatusChipColor,
  toHeroUiChipColor,
} from '@/features/DocumentsFlow/DocumentDetail/documentStatusColors';
import { DocumentTypeIcon } from '@/features/DocumentsFlow/DocumentTypeIcon';
import { cn, formatDateTimeHumanized, formatFileSize } from '@/lib/utils';

import type { DocumentPreviewData, DocumentPreviewFieldTone } from './prototypeTypes';

type DocumentQuickPreviewModalProps = {
  isOpen: boolean;
  data: DocumentPreviewData | null;
  onOpenChange: (open: boolean) => void;
  onOpenPanel?: () => void;
  onCopyTitle?: () => void;
};

function fieldToneClass(tone?: DocumentPreviewFieldTone): string {
  switch (tone) {
    case 'danger':
      return 'text-danger font-medium';
    case 'warning':
      return 'text-warning font-medium';
    case 'success':
      return 'text-success font-medium';
    case 'muted':
      return 'text-muted';
    default:
      return 'text-foreground';
  }
}

export function DocumentQuickPreviewModal({
  isOpen,
  data,
  onOpenChange,
  onOpenPanel,
  onCopyTitle,
}: DocumentQuickPreviewModalProps) {
  return (
    <Modal.Backdrop
      className="z-50"
      isOpen={isOpen && data !== null}
      onOpenChange={onOpenChange}
    >
      <Modal.Container placement="center" size="lg" scroll="inside">
        <Modal.Dialog className="max-w-2xl">
          <Modal.CloseTrigger />
          {data ? (
            <>
              <Modal.Header className="flex flex-col gap-2">
                <div className="flex items-start gap-3 pr-6">
                  <span className="bg-default/60 mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl">
                    <DocumentTypeIcon typeName={data.typeName} className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-muted flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="font-medium tabular-nums">#{data.id}</span>
                      {data.subtitle ? <span>· {data.subtitle}</span> : null}
                    </div>
                    <Modal.Heading className="mt-0.5 break-words">{data.title}</Modal.Heading>
                  </div>
                </div>

                {data.badges.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {data.badges.map((badge) => {
                      const color =
                        badge.color ?? resolveDocumentStatusChipColor(badge.status, badge.label);
                      return (
                        <Chip
                          key={badge.id}
                          className={getDocumentStatusChipClassName(color)}
                          color={toHeroUiChipColor(color)}
                          size="sm"
                          variant="soft"
                        >
                          {badge.label}
                        </Chip>
                      );
                    })}
                  </div>
                ) : null}
              </Modal.Header>

              <Modal.Body className="flex flex-col gap-4">
                {data.fields.length > 0 ? (
                  <dl className="bg-default/35 grid grid-cols-1 gap-x-4 gap-y-2.5 rounded-xl p-3.5 text-sm sm:grid-cols-2">
                    {data.fields.map((field) => (
                      <div key={field.label} className="min-w-0">
                        <dt className="text-muted text-xs">{field.label}</dt>
                        <dd className={cn('break-words', fieldToneClass(field.tone))}>
                          {field.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}

                <div className="flex flex-col gap-1">
                  <span className="text-muted text-xs font-medium">Описание</span>
                  <p className="text-foreground whitespace-pre-wrap break-words text-sm leading-relaxed">
                    {data.description?.trim() ? data.description : 'Описание не указано.'}
                  </p>
                </div>

                {data.comment ? (
                  <div className="border-border bg-default/30 flex flex-col gap-1 rounded-xl border p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted text-xs font-medium">{data.comment.label}</span>
                      {data.comment.actedAt ? (
                        <span className="text-muted text-xs">
                          {formatDateTimeHumanized(data.comment.actedAt)}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-foreground whitespace-pre-wrap break-words">
                      {data.comment.text}
                    </p>
                  </div>
                ) : null}

                {data.coverage ? (
                  <div className="border-border bg-default/30 flex flex-col gap-2 rounded-xl border p-3.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted text-xs font-medium">Охват ознакомления</span>
                      <span className="text-foreground font-semibold tabular-nums">
                        {data.coverage.done} из {data.coverage.total} ({data.coverage.percent}%)
                      </span>
                    </div>
                    <div className="bg-default h-2 overflow-hidden rounded-full">
                      <div
                        className="bg-accent h-full rounded-full transition-all"
                        style={{ width: `${data.coverage.percent}%` }}
                      />
                    </div>
                    <div className="text-muted flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums">
                      <span>Ознакомлены: {data.coverage.acknowledged}</span>
                      <span>Не согласны: {data.coverage.disagreed}</span>
                      <span>Позже: {data.coverage.later}</span>
                      <span>Не отмечены: {data.coverage.pending}</span>
                    </div>
                  </div>
                ) : null}

                {data.isLoadingDetails ? (
                  <div className="text-muted flex items-center gap-2 text-sm">
                    <Spinner size="sm" color="accent" />
                    <span>Загружаем детали участников и вложений…</span>
                  </div>
                ) : null}

                {data.participants && data.participants.length > 0 ? (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-muted text-xs font-medium">
                      Участники ({data.participants.length})
                    </span>
                    <ul className="flex flex-col gap-1.5">
                      {data.participants.map((person) => (
                        <li
                          key={person.id}
                          className="border-border flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="text-foreground truncate font-medium">{person.name}</p>
                            <p className="text-muted truncate text-xs">
                              {person.roleLabel}
                              {person.profession ? ` · ${person.profession}` : ''}
                            </p>
                          </div>
                          {person.statusLabel ? (
                            <Chip
                              size="sm"
                              variant="soft"
                              color={toHeroUiChipColor(
                                resolveDocumentStatusChipColor(person.status, person.statusLabel),
                              )}
                            >
                              {person.statusLabel}
                            </Chip>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {data.files && data.files.length > 0 ? (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-muted text-xs font-medium">
                      Вложения ({data.filesCount ?? data.files.length})
                    </span>
                    <ul className="border-border divide-border divide-y rounded-xl border text-sm">
                      {data.files.map((file) => (
                        <li
                          key={file.key ?? file.id}
                          className="flex items-center justify-between gap-3 px-3 py-2"
                        >
                          <span className="text-foreground truncate">{file.name}</span>
                          {file.size != null ? (
                            <span className="text-muted shrink-0 text-xs tabular-nums">
                              {formatFileSize(file.size)}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {data.warningNote ? (
                  <>
                    <Separator />
                    <p className="text-muted text-xs leading-snug">{data.warningNote}</p>
                  </>
                ) : null}
              </Modal.Body>

              <Modal.Footer className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {onCopyTitle ? (
                    <Button size="sm" variant="secondary" onPress={onCopyTitle}>
                      <Copy className="size-4" />
                      Копировать № и название
                    </Button>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" onPress={() => onOpenChange(false)}>
                    Закрыть
                  </Button>
                  {onOpenPanel ? (
                    <Button
                      size="sm"
                      variant="primary"
                      onPress={() => {
                        onOpenChange(false);
                        onOpenPanel();
                      }}
                    >
                      <ArrowUpRightFromSquare className="size-4" />
                      Открыть в правой панели
                    </Button>
                  ) : null}
                </div>
              </Modal.Footer>
            </>
          ) : null}
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
