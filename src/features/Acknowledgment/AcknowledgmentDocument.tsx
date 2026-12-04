'use client';

import { Button, Chip, Label, Modal, Spinner, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useEffect, useState, type ReactNode } from 'react';

import { toast } from '@/components/Toast';
import { DocumentStatusActionsBar } from '@/features/DocumentsFlow/DocumentDetail/DocumentStatusActionsBar';
import {
  DocumentDetailClose,
  DocumentDetailPending,
} from '@/features/DocumentsFlow/DocumentDetailBackButton';
import { formatDate, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { ackDocumentCleared } from '@/redux/acknowledgment/acknowledgmentSlice';
import { fetchAckDocument, setAckDocumentStatus } from '@/redux/acknowledgment/acknowledgmentThunk';
import type { AckStatus } from '@/types/features/acknowledgment';

import { ACK_STATUS_ACTIONS } from './constants';
import { AcknowledgmentDetailHeader, AcknowledgmentRequisites } from './AcknowledgmentDetailHeader';
import { AcknowledgmentFiles } from './AcknowledgmentFiles';
import {
  AcknowledgmentLifecycleChip,
  AcknowledgmentOverdueChip,
  AcknowledgmentStatusChip,
} from './AcknowledgmentStatusChip';
import { ackAudienceLabel, isAckStatusFinal } from './utils';

import '@/features/DocumentsFlow/documentsFlowResizable.css';

type AcknowledgmentDocumentDetailPanelProps = {
  documentId: number;
  onBack?: () => void;
  detailPanelToggle?: ReactNode;
};

export function AcknowledgmentDocumentDetailPanel({
  documentId,
  onBack,
  detailPanelToggle,
}: AcknowledgmentDocumentDetailPanelProps) {
  const dispatch = useAppDispatch();
  const {
    document: storeDocument,
    documentLoading,
    documentError,
    documentRequestedId,
    actionLoading,
    myItems,
  } = useAppSelector((state) => state.acknowledgment);
  const [disagreeOpen, setDisagreeOpen] = useState(false);
  const [disagreeComment, setDisagreeComment] = useState('');
  const [statusBarKey, setStatusBarKey] = useState(0);
  const [requisitesExpanded, setRequisitesExpanded] = useState(false);

  useEffect(() => {
    setDisagreeOpen(false);
    setDisagreeComment('');
    void dispatch(fetchAckDocument(documentId)).catch(() => {
      // Ошибка уже в documentError; без catch она уходила в unhandledrejection
    });
  }, [dispatch, documentId]);

  useEffect(() => {
    return () => {
      dispatch(ackDocumentCleared());
    };
  }, [dispatch]);

  // Самовосстановление (FE-25): если запрошен этот документ, загрузка не идёт,
  // ошибки нет, а в сторе лежит чужая карточка или пусто — перезапрашиваем,
  // иначе панель оставалась на вечном спиннере.
  useEffect(() => {
    if (documentRequestedId !== documentId || documentLoading || documentError) return;
    if (storeDocument?.id === documentId) return;
    void dispatch(fetchAckDocument(documentId)).catch(() => {
      // Ошибка уже в documentError
    });
  }, [dispatch, documentError, documentId, documentLoading, documentRequestedId, storeDocument?.id]);

  const listPreview = myItems.find((row) => row.id === documentId);
  const detailReady = storeDocument?.id === documentId;
  // Пока detail не пришёл, показываем только строку из списка. Подмешивать сюда
  // поля из storeDocument нельзя: там может лежать другой документ.
  const document = detailReady ? storeDocument : (listPreview ?? null);

  const saveStatus = async (status: AckStatus, comment?: string) => {
    if (!document || !detailReady) return;
    const trimmed = comment?.trim() ?? '';
    if (status === 'DISAGREED' && !trimmed) {
      toast.error('Нужен комментарий', {
        description: 'Для отметки «ознакомлен, не согласен» напишите, с чем не согласны.',
      });
      return;
    }

    try {
      await dispatch(setAckDocumentStatus(document.id, status, trimmed || undefined));
      setDisagreeOpen(false);
      setDisagreeComment('');
      toast.success('Отметка сохранена', {
        description:
          status === 'LATER'
            ? 'Документ останется в списке, пока не поставите окончательную отметку.'
            : 'Обязанность закрыта. Отметку уже не сменить.',
      });
    } catch {
      // apiFetch показал тост
    }
  };

  const handleStatus = (status: AckStatus) => {
    if (status === 'DISAGREED') {
      setDisagreeOpen(true);
      return;
    }
    void saveStatus(status);
  };

  const dismissDisagree = () => {
    setDisagreeOpen(false);
    setStatusBarKey((key) => key + 1);
  };

  const files = (detailReady ? storeDocument?.files : listPreview?.files) ?? [];

  if (!document) {
    if (documentError) {
      return (
        <DocumentDetailPending onBack={onBack} detailPanelToggle={detailPanelToggle}>
          <p className="text-danger text-sm" role="alert">
            {documentError === 'access_denied'
              ? 'Этот документ вам не адресован.'
              : 'Документ не найден или уже удалён.'}
          </p>
        </DocumentDetailPending>
      );
    }
    if (documentLoading || !documentError) {
      return (
        <DocumentDetailPending onBack={onBack} detailPanelToggle={detailPanelToggle}>
          <Spinner color="accent" size="lg" />
        </DocumentDetailPending>
      );
    }
    return <DocumentDetailPending onBack={onBack} detailPanelToggle={detailPanelToggle} />;
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-4 py-4">
      {!detailReady && documentError ? (
        <p className="text-danger mb-3 text-sm" role="alert">
          {documentError === 'access_denied'
            ? 'Этот документ вам не адресован — показаны только данные из списка.'
            : 'Не удалось загрузить документ целиком — показаны только данные из списка.'}
        </p>
      ) : null}
      <AcknowledgmentDetailHeader
        title={document.title}
        meta={[
          document.category?.name,
          document.deadline ? `Срок: ${formatDate(document.deadline)}` : 'Без срока',
          document.publishedAt ? formatDateTimeHumanized(document.publishedAt) : null,
        ]
          .filter(Boolean)
          .join(' · ')}
        leading={<DocumentDetailClose onBack={onBack} detailPanelToggle={detailPanelToggle} />}
        chips={
          <>
            <AcknowledgmentLifecycleChip document={document} />
            <AcknowledgmentStatusChip status={document.myStatus} label={document.myStatusLabel} />
            {document.isOverdue ? <AcknowledgmentOverdueChip /> : null}
          </>
        }
      />

      <div className="flex flex-col gap-3 pt-3 pb-1">
        {isAckStatusFinal(document.myStatus) ? (
          <Widget className="flex flex-col gap-2 p-4">
            <Widget.Title>Отметка</Widget.Title>
            <AcknowledgmentStatusChip status={document.myStatus} label={document.myStatusLabel} />
            {document.myActedAt ? (
              <p className="text-muted text-xs">{formatDateTimeHumanized(document.myActedAt)}</p>
            ) : null}
            {document.myComment ? (
              <p className="text-foreground whitespace-pre-wrap text-sm">{document.myComment}</p>
            ) : null}
            <p className="text-muted text-xs">Отметку назад не отыграть.</p>
          </Widget>
        ) : (
          <div className="border-border bg-default/60 rounded-xl border p-3">
            <DocumentStatusActionsBar
              key={statusBarKey}
              allowedStatuses={[...ACK_STATUS_ACTIONS]}
              currentStatus={document.myStatus ?? null}
              label="Ваша отметка"
              saving={actionLoading || !detailReady}
              onSelectStatus={(status) => handleStatus(status as AckStatus)}
            />
          </div>
        )}

        <AcknowledgmentFiles documentId={documentId} files={files} />

        <AcknowledgmentRequisites
          expanded={requisitesExpanded}
          onExpandedChange={setRequisitesExpanded}
          rows={[
            { label: 'Название', value: document.title },
            { label: 'Категория', value: document.category?.name ?? '—' },
            {
              label: 'Статус документа',
              value: <AcknowledgmentLifecycleChip document={document} />,
            },
            {
              label: 'Ваша отметка',
              value: (
                <AcknowledgmentStatusChip status={document.myStatus} label={document.myStatusLabel} />
              ),
            },
            {
              label: 'Срок',
              value: (
                <span className={document.isOverdue ? 'text-danger font-medium' : undefined}>
                  {document.deadline ? formatDate(document.deadline) : 'без срока'}
                </span>
              ),
            },
            {
              label: 'Опубликован',
              value: document.publishedAt ? formatDateTimeHumanized(document.publishedAt) : '—',
            },
            { label: 'Аудитория', value: ackAudienceLabel(document.audience) },
            {
              label: 'Описание',
              value: document.description ? (
                <span className="whitespace-pre-wrap">{document.description}</span>
              ) : (
                '—'
              ),
            },
          ]}
        />
      </div>

      <Modal.Backdrop
        isOpen={disagreeOpen}
        onOpenChange={(open) => {
          if (!open) dismissDisagree();
        }}
      >
        <Modal.Container placement="center">
          <Modal.Dialog className="max-w-md">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>Ознакомлен, не согласен</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <TextField isRequired className="w-full">
                <div className="flex w-full items-center justify-between gap-2">
                  <Label>Причина несогласия</Label>
                  {disagreeComment.trim() ? (
                    <Chip color="warning" size="sm" variant="soft">
                      <Chip.Label>Черновик</Chip.Label>
                    </Chip>
                  ) : null}
                </div>
                <TextArea
                  autoFocus
                  rows={4}
                  value={disagreeComment}
                  placeholder="Обязателен, если не согласны"
                  onChange={(event) => setDisagreeComment(event.target.value)}
                />
              </TextField>
            </Modal.Body>
            <Modal.Footer className="flex justify-end gap-2">
              <Button
                variant="primary"
                className="!bg-danger !text-white hover:!bg-danger/90"
                isDisabled={actionLoading || !disagreeComment.trim() || !detailReady}
                onPress={() => void saveStatus('DISAGREED', disagreeComment)}
              >
                {actionLoading ? <Spinner size="sm" color="current" /> : null}
                Сохранить
              </Button>
              <Button variant="secondary" isDisabled={actionLoading} onPress={dismissDisagree}>
                Отмена
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </div>
  );
}

export default AcknowledgmentDocumentDetailPanel;
