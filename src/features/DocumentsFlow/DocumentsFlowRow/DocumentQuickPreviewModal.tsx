'use client';

import { ArrowUpRightFromSquare, Copy } from '@gravity-ui/icons';
import { Button, Chip, Modal, Spinner } from '@heroui/react';

import {
  resolveDocumentStatusChipColor,
  toHeroUiChipColor,
} from '@/features/DocumentsFlow/DocumentDetail/documentStatusColors';
import { DocumentTypeIcon } from '@/features/DocumentsFlow/DocumentTypeIcon';
import { formatFileSize } from '@/lib/utils';

import {
  DocumentPreviewBadges,
  DocumentPreviewComment,
  DocumentPreviewCoverageCard,
  DocumentPreviewFields,
} from './DocumentPreviewParts';
import type { DocumentPreviewData } from './types';

type DocumentQuickPreviewModalProps = {
  isOpen: boolean;
  data: DocumentPreviewData | null;
  onOpenChange: (open: boolean) => void;
  onOpenPanel?: () => void;
  onCopyTitle?: () => void;
};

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

                <DocumentPreviewBadges badges={data.badges} />
              </Modal.Header>

              <Modal.Body className="flex flex-col gap-4">
                <DocumentPreviewFields fields={data.fields} />

                <div className="flex flex-col gap-1">
                  <span className="text-muted text-xs font-medium">Описание</span>
                  <p className="text-foreground whitespace-pre-wrap break-words text-sm leading-relaxed">
                    {data.description?.trim() ? data.description : 'Описание не указано.'}
                  </p>
                </div>

                {data.comment ? <DocumentPreviewComment comment={data.comment} /> : null}
                {data.coverage ? <DocumentPreviewCoverageCard coverage={data.coverage} /> : null}

                {data.isLoadingDetails ? (
                  <div className="text-muted flex items-center gap-2 text-sm">
                    <Spinner size="sm" color="accent" />
                    <span>Загружаем детали документа…</span>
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
