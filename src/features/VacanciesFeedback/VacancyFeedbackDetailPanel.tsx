'use client';

import {
  ArrowDownToLine,
  ArrowLeft,
  Envelope,
  Eye,
  File,
  Handset,
} from '@gravity-ui/icons';
import { Button, Spinner, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { toast } from '@/components/Toast';
import {
  isDocumentDocxFile,
  isDocumentPdfFile,
} from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import { downloadAuthedFile } from '@/lib/download';
import { cn, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetVacancyFeedbackDetail } from '@/redux/vacanciesFeedback/vacanciesFeedbackSlice';
import {
  fetchVacancyFeedbackDetail,
  updateVacancyFeedback,
} from '@/redux/vacanciesFeedback/vacanciesFeedbackThunk';
import type { VacancyFeedbackResume } from '@/types/features/vacanciesFeedback';

import { VacancyFeedbackStatusChip } from './components/VacancyFeedbackStatusChip';
import { VACANCY_FEEDBACK_STATUS_CHOICES } from './constants';
import { getVacancyFeedbackStatusColor } from './utils';

const ACTIVE_STATUS_BUTTON_CLASS = {
  accent: 'bg-accent text-white hover:bg-accent/90',
  warning: 'bg-warning text-white hover:bg-warning/90',
  success: 'bg-success text-white hover:bg-success/90',
  danger: 'bg-danger text-white hover:bg-danger/90',
  default: 'bg-foreground text-white hover:bg-foreground/90',
} as const;

type VacancyFeedbackDetailPanelProps = {
  feedbackId: number;
  flushTop?: boolean;
  onBack?: () => void;
  detailPanelToggle?: ReactNode;
};

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-y-0.5 border-b border-default/20 py-2 text-sm last:border-b-0 sm:grid-cols-[minmax(100px,140px)_1fr] sm:gap-x-3">
      <span className="text-muted font-medium">{label}</span>
      <span className="text-foreground break-words">{value}</span>
    </div>
  );
}

function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <ButtonIcon
      className="-ml-2 mt-0.5 shrink-0"
      label="Вернуться к списку"
      size="sm"
      variant="ghost"
      onPress={onBack}
    >
      <ArrowLeft className="size-5" />
    </ButtonIcon>
  );
}

function resumeKind(file: VacancyFeedbackResume) {
  return { filename: file.originalName, contentType: file.mimeType };
}

function canPreviewResume(file: VacancyFeedbackResume): boolean {
  const kind = resumeKind(file);
  return isDocumentPdfFile(kind) || isDocumentDocxFile(kind);
}

export function VacancyFeedbackDetailPanel({
  feedbackId,
  flushTop = false,
  onBack,
  detailPanelToggle,
}: VacancyFeedbackDetailPanelProps) {
  const dispatch = useAppDispatch();
  const { detail, detailLoading, detailError, updateLoading } = useAppSelector(
    (state) => state.vacanciesFeedback,
  );

  const [adminComment, setAdminComment] = useState('');
  const initializedDetailId = useRef<number | null>(null);
  const [resumeBusy, setResumeBusy] = useState(false);
  const [previewResume, setPreviewResume] = useState(false);

  useEffect(() => {
    initializedDetailId.current = null;
    void dispatch(fetchVacancyFeedbackDetail(feedbackId));
  }, [dispatch, feedbackId]);

  useEffect(() => {
    return () => {
      dispatch(resetVacancyFeedbackDetail());
    };
  }, [dispatch]);

  useEffect(() => {
    if (detail?.id === feedbackId && initializedDetailId.current !== feedbackId) {
      initializedDetailId.current = feedbackId;
      setAdminComment(detail.adminComment ?? '');
    }
  }, [detail, feedbackId]);

  const handleStatusChange = useCallback(
    async (status: string) => {
      if (!detail || detail.id !== feedbackId || detail.status === status) return;

      try {
        await dispatch(updateVacancyFeedback(feedbackId, { status }));
        toast.success('Статус обновлён');
      } catch {
        // apiFetch toast
      }
    },
    [detail, dispatch, feedbackId],
  );

  const handleSaveComment = useCallback(async () => {
    try {
      await dispatch(
        updateVacancyFeedback(feedbackId, {
          adminComment: adminComment.trim(),
        }),
      );
      toast.success('Комментарий сохранён');
    } catch {
      // apiFetch toast
    }
  }, [adminComment, dispatch, feedbackId]);

  const handleOpenResume = useCallback(() => {
    if (detail?.resume && canPreviewResume(detail.resume)) setPreviewResume(true);
  }, [detail]);

  const handleDownloadResume = useCallback(async () => {
    if (!detail?.resume) return;
    setResumeBusy(true);
    try {
      await downloadAuthedFile(
        `${detail.resume.url}?download=1`,
        detail.resume.originalName,
      );
    } catch {
      toast.error('Не удалось скачать резюме');
    } finally {
      setResumeBusy(false);
    }
  }, [detail]);

  const detailMatches = detail?.id === feedbackId;

  if (!detailMatches && (detailLoading || !detailError)) {
    return (
      <div className="relative flex h-full items-center justify-center p-6">
        {onBack ? (
          <div className="absolute left-4 top-4">
            <BackButton onBack={onBack} />
          </div>
        ) : null}
        <Spinner className="spinner-balanced" color="accent" size="lg" />
      </div>
    );
  }

  if (!detailMatches && detailError) {
    return (
      <div className="flex flex-col items-start gap-3 px-2 py-6 md:px-6">
        {onBack ? <BackButton onBack={onBack} /> : null}
        <p className="text-danger text-sm" role="alert">
          {detailError}
        </p>
      </div>
    );
  }

  if (!detail) {
    return null;
  }

  return (
    <div
      className={cn(
        'flex min-h-0 w-full flex-1 flex-col overflow-hidden',
        flushTop && 'pt-0',
      )}
    >
      <div className="sticky top-0 z-10 min-w-0 px-2 pt-4 pb-3 md:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-1">
            {onBack ? <BackButton onBack={onBack} /> : null}
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              {detailPanelToggle ? (
                <div className="flex shrink-0">{detailPanelToggle}</div>
              ) : null}
            </div>
          </div>
        </div>
        <div className="mt-2 flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h1 className="text-foreground min-w-0 truncate text-lg font-semibold">
              {detail.id}. Вакансия - {detail.vacancyTitleSnapshot}
            </h1>
            <VacancyFeedbackStatusChip
              status={detail.status}
              statusLabel={detail.statusLabel}
            />
          </div>
          <p className="text-muted text-sm break-words">
            {detail.fio}
            {' · '}
            {detail.vacancyTitleSnapshot}
            {' · '}
            {formatDateTimeHumanized(detail.createdAt)}
          </p>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-2 py-3 md:px-6">
        <Widget className="w-full shrink-0 !overflow-visible">
          <Widget.Header>
            <Widget.Title>Данные кандидата</Widget.Title>
          </Widget.Header>
          <Widget.Content className="!overflow-visible">
            <InfoRow label="ФИО" value={detail.fio} />
            <InfoRow
              label="Телефон"
              value={
                detail.phone ? (
                  <a
                    className="inline-flex items-center gap-1.5 hover:text-accent hover:underline"
                    href={`tel:${detail.phone}`}
                  >
                    <Handset className="size-3.5 shrink-0" />
                    {detail.phone}
                  </a>
                ) : (
                  '—'
                )
              }
            />
            <InfoRow
              label="Email"
              value={
                detail.email ? (
                  <a
                    className="inline-flex items-center gap-1.5 hover:text-accent hover:underline"
                    href={`mailto:${detail.email}`}
                  >
                    <Envelope className="size-3.5 shrink-0" />
                    {detail.email}
                  </a>
                ) : (
                  '—'
                )
              }
            />
          </Widget.Content>
        </Widget>

        <Widget className="w-full shrink-0 !overflow-visible">
          <Widget.Header>
            <Widget.Title>Отклик</Widget.Title>
          </Widget.Header>
          <Widget.Content className="!overflow-visible">
            <InfoRow label="Вакансия" value={detail.vacancyTitleSnapshot} />
            <InfoRow
              label="Статус"
              value={
                <VacancyFeedbackStatusChip
                  status={detail.status}
                  statusLabel={detail.statusLabel}
                />
              }
            />
            <InfoRow
              label="Дата подачи"
              value={formatDateTimeHumanized(detail.createdAt)}
            />
            <InfoRow
              label="Обновлён"
              value={formatDateTimeHumanized(detail.updatedAt)}
            />
            {detail.coverLetter ? (
              <InfoRow
                label="Сопроводительное"
                value={
                  <p className="whitespace-pre-wrap">{detail.coverLetter}</p>
                }
              />
            ) : null}
          </Widget.Content>
        </Widget>

        {detail.resume ? (
          <Widget className="w-full shrink-0">
            <Widget.Header>
              <Widget.Title>Резюме</Widget.Title>
            </Widget.Header>
            <Widget.Content>
              <div className="flex flex-wrap items-center gap-3">
                <div className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-lg">
                  <File className="text-muted size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {detail.resume.originalName}
                  </p>
                  <p className="text-muted text-xs">{detail.resume.sizeLabel}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {canPreviewResume(detail.resume) ? (
                    <Button
                      size="sm"
                      variant="tertiary"
                      onPress={handleOpenResume}
                    >
                      <Eye className="size-4" />
                      Открыть
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="primary"
                    isPending={resumeBusy}
                    onPress={() => void handleDownloadResume()}
                  >
                    <ArrowDownToLine className="size-4" />
                    Скачать
                  </Button>
                </div>
              </div>
            </Widget.Content>
          </Widget>
        ) : null}

        <Widget className="w-full shrink-0">
          <Widget.Header>
            <Widget.Title>Изменить статус</Widget.Title>
          </Widget.Header>
          <Widget.Content>
            <div className="flex flex-wrap gap-2">
              {VACANCY_FEEDBACK_STATUS_CHOICES.map((choice) => {
                const isActive = detail.status === choice.value;
                const color = getVacancyFeedbackStatusColor(choice.value);
                return (
                  <Button
                    key={choice.value}
                    size="sm"
                    variant={isActive ? 'primary' : 'tertiary'}
                    className={cn(isActive && ACTIVE_STATUS_BUTTON_CLASS[color])}
                    isDisabled={updateLoading}
                    onPress={() => void handleStatusChange(choice.value)}
                  >
                    {choice.label}
                  </Button>
                );
              })}
            </div>
          </Widget.Content>
        </Widget>

        <Widget className="w-full shrink-0">
          <Widget.Header>
            <Widget.Title>Комментарий администратора</Widget.Title>
          </Widget.Header>
          <Widget.Content className="space-y-3">
            <TextField aria-label="Комментарий администратора">
              <TextArea
                rows={4}
                value={adminComment}
                onChange={(event) => setAdminComment(event.target.value)}
                placeholder="Комментарий администратора"
              />
            </TextField>
            <div className="flex justify-end">
              <Button
                variant="primary"
                size="sm"
                isPending={updateLoading}
                onPress={() => void handleSaveComment()}
              >
                Сохранить комментарий
              </Button>
            </div>
          </Widget.Content>
        </Widget>
      </div>

      {detail.resume && previewResume && isDocumentPdfFile(resumeKind(detail.resume)) ? (
        <DialogPdfPreview
          downloadUrl={`${detail.resume.url}?download=1`}
          filename={detail.resume.originalName}
          isOpen
          url={detail.resume.url}
          onOpenChange={(open) => {
            if (!open) setPreviewResume(false);
          }}
        />
      ) : null}

      {detail.resume && previewResume && isDocumentDocxFile(resumeKind(detail.resume)) ? (
        <DialogDocxPreview
          downloadUrl={`${detail.resume.url}?download=1`}
          filename={detail.resume.originalName}
          isOpen
          url={detail.resume.url}
          onOpenChange={(open) => {
            if (!open) setPreviewResume(false);
          }}
        />
      ) : null}
    </div>
  );
}
