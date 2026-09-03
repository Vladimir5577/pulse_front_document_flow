'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Button, Chip, Label, Skeleton, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { formatDate, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { ackDocumentCleared } from '@/redux/acknowledgment/acknowledgmentSlice';
import { fetchAckDocument, setAckDocumentStatus } from '@/redux/acknowledgment/acknowledgmentThunk';
import type { AckStatus } from '@/types/features/acknowledgment';

import { AcknowledgmentFiles, AcknowledgmentDownloadAllButton } from './AcknowledgmentFiles';
import { AcknowledgmentNav } from './AcknowledgmentNav';
import { AcknowledgmentLifecycleChip, AcknowledgmentStatusChip } from './AcknowledgmentStatusChip';
import { isAckStatusFinal } from './utils';

export default function AcknowledgmentDocument() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const documentId = Number.parseInt(params.id, 10);
  const { document, documentLoading, documentError, actionLoading } = useAppSelector(
    (state) => state.acknowledgment,
  );
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (!Number.isFinite(documentId) || documentId <= 0) return;
    void dispatch(fetchAckDocument(documentId));
    return () => {
      dispatch(ackDocumentCleared());
    };
  }, [dispatch, documentId]);

  const handleStatus = async (status: AckStatus) => {
    if (!document) return;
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
      if (status !== 'LATER') {
        router.push('/acknowledgment');
      }
    } catch {
      // apiFetch показал тост
    }
  };

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-6 md:px-6">
      <AcknowledgmentNav />
      <div className="mb-3">
        <Button size="sm" variant="ghost" onPress={() => router.push('/acknowledgment')}>
          <ArrowLeft className="size-4" />
          К списку
        </Button>
      </div>

      {documentLoading && !document ? (
        <Widget className="flex flex-col gap-3 p-4">
          <Skeleton className="h-7 w-2/3 rounded" />
          <Skeleton className="h-4 w-1/3 rounded" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </Widget>
      ) : null}

      {documentError && !document ? (
        <Widget className="p-4">
          <p className="text-danger text-sm" role="alert">
            {documentError === 'access_denied'
              ? 'Этот документ вам не адресован.'
              : 'Документ не найден или уже удалён.'}
          </p>
        </Widget>
      ) : null}

      {document ? (
        <div className="flex flex-col gap-4">
          <Widget className="flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                {document.category ? (
                  <p className="text-muted text-[11px] font-semibold tracking-wide uppercase">
                    {document.category.name}
                  </p>
                ) : null}
                <h1 className="text-foreground text-lg font-semibold leading-tight sm:text-xl">
                  {document.title}
                </h1>
              </div>
              <div className="flex flex-wrap gap-1">
                <AcknowledgmentLifecycleChip document={document} />
                {document.isOverdue ? (
                  <Chip size="sm" color="danger" variant="primary" className="text-white">
                    <Chip.Label className="text-white">Просрочен</Chip.Label>
                  </Chip>
                ) : null}
              </div>
            </div>

            <dl className="text-muted grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
              {document.deadline ? (
                <div>
                  <dt className="text-xs uppercase">Срок</dt>
                  <dd className={document.isOverdue ? 'text-danger font-medium' : 'text-foreground'}>
                    {formatDate(document.deadline)}
                  </dd>
                </div>
              ) : null}
              {document.publishedAt ? (
                <div>
                  <dt className="text-xs uppercase">Опубликован</dt>
                  <dd className="text-foreground">{formatDateTimeHumanized(document.publishedAt)}</dd>
                </div>
              ) : null}
              {document.audience ? (
                <div>
                  <dt className="text-xs uppercase">Аудитория</dt>
                  <dd className="text-foreground">
                    {document.audience === 'ALL' ? 'Все сотрудники' : 'Выбранные сотрудники'}
                  </dd>
                </div>
              ) : null}
            </dl>

            {document.description ? (
              <p className="text-foreground whitespace-pre-wrap text-sm">{document.description}</p>
            ) : null}
          </Widget>

          <Widget className="flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Widget.Title>Файлы</Widget.Title>
              <AcknowledgmentDownloadAllButton documentId={document.id} files={document.files ?? []} />
            </div>
            <AcknowledgmentFiles documentId={document.id} files={document.files ?? []} />
          </Widget>

          <Widget className="flex flex-col gap-3 p-4">
            <Widget.Title>Отметка</Widget.Title>
            {isAckStatusFinal(document.myStatus) ? (
              <div className="flex flex-col gap-2">
                <AcknowledgmentStatusChip status={document.myStatus} label={document.myStatusLabel} />
                {document.myActedAt ? (
                  <p className="text-muted text-xs">
                    {formatDateTimeHumanized(document.myActedAt)}
                  </p>
                ) : null}
                {document.myComment ? (
                  <p className="text-foreground whitespace-pre-wrap text-sm">{document.myComment}</p>
                ) : null}
                <p className="text-muted text-xs">Отметку назад не отыграть.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {document.myStatus === 'LATER' ? (
                  <AcknowledgmentStatusChip status="LATER" label={document.myStatusLabel} />
                ) : null}
                <TextField className="w-full">
                  <Label>Комментарий</Label>
                  <TextArea
                    rows={3}
                    value={comment}
                    placeholder="Обязателен, если не согласны"
                    onChange={(event) => setComment(event.target.value)}
                  />
                </TextField>
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <Button
                    className="w-full sm:w-auto"
                    variant="primary"
                    isDisabled={actionLoading}
                    onPress={() => void handleStatus('ACKNOWLEDGED')}
                  >
                    Ознакомлен
                  </Button>
                  <Button
                    className="w-full sm:w-auto"
                    variant="danger"
                    isDisabled={actionLoading}
                    onPress={() => void handleStatus('DISAGREED')}
                  >
                    Ознакомлен, не согласен
                  </Button>
                  <Button
                    className="w-full sm:w-auto"
                    variant="secondary"
                    isDisabled={actionLoading}
                    onPress={() => void handleStatus('LATER')}
                  >
                    Ознакомлюсь позже
                  </Button>
                </div>
                <p className="text-muted text-xs">
                  «Позже» не снимает документ со счётчика. «Не согласен» закрывает обязанность —
                  документ вы прочитали, возражение увидит делопроизводство.
                </p>
              </div>
            )}
          </Widget>
        </div>
      ) : null}
    </div>
  );
}
