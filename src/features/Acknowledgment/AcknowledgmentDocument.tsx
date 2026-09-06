'use client';

import { Badge, Label, Spinner, Tabs, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { DocumentStatusActionsBar } from '@/features/DocumentsFlow/DocumentDetail/DocumentStatusActionsBar';
import { DocumentDetailBackButton } from '@/features/DocumentsFlow/DocumentDetailBackButton';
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
};

export function AcknowledgmentDocumentDetailPanel({
  documentId,
  onBack,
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
  const [comment, setComment] = useState('');
  const [requisitesExpanded, setRequisitesExpanded] = useState(true);

  useEffect(() => {
    setComment('');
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

  const handleStatus = async (status: AckStatus) => {
    if (!document || !detailReady) return;
    const trimmed = comment.trim();
    if (status === 'DISAGREED' && !trimmed) {
      toast.error('Нужен комментарий', {
        description: 'Для отметки «ознакомлен, не согласен» напишите, с чем не согласны.',
      });
      return;
    }

    try {
      await dispatch(setAckDocumentStatus(document.id, status, trimmed || undefined));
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

  const files = (detailReady ? storeDocument?.files : listPreview?.files) ?? [];

  if (!document) {
    if (documentError) {
      return (
        <p className="text-danger px-4 py-6 text-sm" role="alert">
          {documentError === 'access_denied'
            ? 'Этот документ вам не адресован.'
            : 'Документ не найден или уже удалён.'}
        </p>
      );
    }
    if (documentLoading || !documentError) {
      return (
        <div className="flex min-h-full flex-1 items-center justify-center p-6">
          <Spinner color="accent" size="lg" />
        </div>
      );
    }
    return null;
  }

  return (
    <Tabs
      className="documents-flow-detail-tabs documents-flow-detail-tabs--flush documents-flow-detail-tabs--clip flex h-full min-h-0 w-full flex-col"
      defaultSelectedKey="main"
    >
      <div className="min-w-0 w-full shrink-0 px-4 pt-4">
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
          leading={onBack ? <DocumentDetailBackButton onBack={onBack} /> : null}
          chips={
            <>
              <AcknowledgmentLifecycleChip document={document} />
              <AcknowledgmentStatusChip status={document.myStatus} label={document.myStatusLabel} />
              {document.isOverdue ? <AcknowledgmentOverdueChip /> : null}
            </>
          }
        >
          <Tabs.ListContainer className="min-w-0 px-0">
            <Tabs.List
              aria-label="Разделы документа"
              className="w-full overflow-x-auto overflow-y-clip [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <Tabs.Tab id="main" className="min-w-0 flex-1 px-2 text-xs sm:px-3 sm:text-sm">
                Основное
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="files" className="min-w-0 flex-1 px-2 text-xs sm:px-3 sm:text-sm">
                <span className="inline-flex items-center gap-1.5">
                  Файлы
                  {files.length > 0 ? (
                    <Badge
                      className="static aspect-square min-h-7 min-w-7 rounded-full transform-none font-semibold tabular-nums"
                      color="accent"
                      size="md"
                      variant="soft"
                    >
                      {files.length}
                    </Badge>
                  ) : null}
                </span>
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.ListContainer>
        </AcknowledgmentDetailHeader>
      </div>

      <Tabs.Panel id="main" className="flex flex-col gap-3 px-4 py-3">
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
              allowedStatuses={[...ACK_STATUS_ACTIONS]}
              currentStatus={document.myStatus ?? null}
              label="Ваша отметка"
              saving={actionLoading || !detailReady}
              onSelectStatus={(status) => void handleStatus(status as AckStatus)}
            />
            <TextField className="mt-3 w-full">
              <Label>Комментарий</Label>
              <TextArea
                rows={3}
                value={comment}
                placeholder="Обязателен, если не согласны"
                onChange={(event) => setComment(event.target.value)}
              />
            </TextField>
            <p className="text-muted mt-2 text-xs">
              «Позже» не снимает документ со счётчика. «Не согласен» закрывает обязанность — документ
              вы прочитали, возражение увидит делопроизводство.
            </p>
          </div>
        )}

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
      </Tabs.Panel>

      <Tabs.Panel id="files" className="flex flex-col gap-3 px-4 pt-3 pb-4">
        <AcknowledgmentFiles documentId={documentId} files={files} />
      </Tabs.Panel>
    </Tabs>
  );
}

export default AcknowledgmentDocumentDetailPanel;
