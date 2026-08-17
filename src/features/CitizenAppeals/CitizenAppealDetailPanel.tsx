'use client';

import { ArrowLeft, CircleCheck, Clock, Envelope, Handset, MapPin } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Avatar,
  Button,
  Spinner,
  TextArea,
  TextField,
} from '@heroui/react';
import { Segment, Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';

import { ButtonCopy } from '@/components/ButtonCopy';
import { ButtonIcon } from '@/components/ButtonIcon';
import { toast } from '@/components/Toast';
import { cn, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetCitizenAppealDetail } from '@/redux/citizenAppeals/citizenAppealsSlice';
import {
  fetchCitizenAppealDetail,
  updateCitizenAppeal,
} from '@/redux/citizenAppeals/citizenAppealsThunk';

import { CitizenAppealFiles } from './CitizenAppealFiles';
import { CITIZEN_APPEAL_STATUS_CHOICES } from './constants';
import {
  buildCitizenAppealCopyText,
  getCitizenAppealCityLabel,
  getCitizenAppealInitials,
  getCitizenAppealTypeLabel,
} from './utils';

type CitizenAppealDetailPanelProps = {
  appealId: number;
  /** Skip desktop offset reserved for the list-panel toggle. */
  flushTop?: boolean;
  /** Показать стрелку возврата к списку (мобильный режим). */
  onBack?: () => void;
};

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-y-0.5 border-b border-default/20 py-2 text-sm last:border-b-0 sm:grid-cols-[minmax(100px,140px)_1fr] sm:gap-x-3">
      <span className="text-muted font-medium">{label}</span>
      <span className="text-foreground break-words">{value}</span>
    </div>
  );
}

/** Компактная стрелка «к списку» для мобильной шапки панели. */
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

export function CitizenAppealDetailPanel({
  appealId,
  flushTop = false,
  onBack,
}: CitizenAppealDetailPanelProps) {
  const dispatch = useAppDispatch();
  const { detail, detailLoading, detailError, updateLoading } = useAppSelector(
    (state) => state.citizenAppeals,
  );

  const [adminComment, setAdminComment] = useState('');

  useEffect(() => {
    void dispatch(fetchCitizenAppealDetail(appealId));
  }, [appealId, dispatch]);

  // Reset only on unmount — resetting on every appealId change wiped loading mid-switch.
  useEffect(() => {
    return () => {
      dispatch(resetCitizenAppealDetail());
    };
  }, [dispatch]);

  useEffect(() => {
    if (detail?.id === appealId) {
      setAdminComment(detail.adminComment ?? '');
    }
  }, [appealId, detail]);

  const handleStatusChange = useCallback(
    async (status: string) => {
      if (detail?.id === appealId && detail.status === status) return;
      try {
        await dispatch(updateCitizenAppeal(appealId, { status }));
        toast.success('Статус обновлён');
      } catch {
        // apiFetch toast
      }
    },
    [appealId, detail, dispatch],
  );

  const handleSaveComment = useCallback(async () => {
    try {
      await dispatch(
        updateCitizenAppeal(appealId, {
          adminComment: adminComment.trim() || null,
        }),
      );
      toast.success('Комментарий сохранён');
    } catch {
      // apiFetch toast
    }
  }, [adminComment, appealId, dispatch]);

  const detailMatches = detail?.id === appealId;

  if (!detailMatches && (detailLoading || !detailError)) {
    return (
      <div className="relative flex h-full items-center justify-center p-6">
        {onBack ? (
          <div className="absolute left-4 top-4">
            <BackButton onBack={onBack} />
          </div>
        ) : null}
        <Spinner color="accent" size="lg" />
      </div>
    );
  }

  if (!detailMatches && detailError) {
    return (
      <div className="flex flex-col items-start gap-3 px-4 py-6">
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
        'documents-flow-detail-tabs flex min-h-0 w-full flex-1 flex-col',
        flushTop && 'documents-flow-detail-tabs--flush',
      )}
    >
      <div className="sticky top-0 z-10 shrink-0 min-w-0 px-4 pt-4 pb-4">
        <div className="border-border bg-default/60 rounded-xl border p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-start gap-1">
              {onBack ? <BackButton onBack={onBack} /> : null}
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <h1 className="text-foreground truncate text-base font-semibold leading-tight sm:text-lg">
                  Обращение {detail.publicId}
                </h1>
                <p className="text-muted text-xs leading-snug break-words sm:text-sm">
                  {getCitizenAppealTypeLabel(detail)}
                  {' · '}
                  {getCitizenAppealCityLabel(detail.city)}
                  {' · '}
                  {formatDateTimeHumanized(detail.createdAt)}
                </p>
              </div>
            </div>
            <ButtonCopy
              className="shrink-0"
              textToCopy={buildCitizenAppealCopyText(detail)}
              successMessage="Содержимое обращения скопировано"
            />
          </div>
        </div>
      </div>

      <div
        id="tour-citizen-appeals-detail-tabs"
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3 pb-4"
      >
        <div
          id="tour-citizen-appeals-detail-status"
          className="border-border bg-default/60 shrink-0 rounded-xl border p-3"
        >
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">Изменить статус</p>
            <Segment
              aria-label="Изменить статус обращения"
              isDisabled={updateLoading}
              selectedKey={detail.status === 'new' ? null : detail.status}
              onSelectionChange={(key: Key) => {
                void handleStatusChange(String(key));
              }}
            >
              {CITIZEN_APPEAL_STATUS_CHOICES.filter((choice) => choice.value !== 'new').map(
                (choice) => {
                  const Icon = choice.value === 'done' ? CircleCheck : Clock;
                  return (
                    <Segment.Item
                      key={choice.value}
                      className={
                        choice.value === 'done'
                          ? 'data-[selected=true]:text-white [&[data-selected=true]_[data-slot=segment-indicator]]:bg-success'
                          : 'data-[selected=true]:text-white [&[data-selected=true]_[data-slot=segment-indicator]]:bg-warning'
                      }
                      id={choice.value}
                    >
                      <Icon className="size-4" />
                      {choice.label}
                    </Segment.Item>
                  );
                },
              )}
            </Segment>
          </div>
        </div>

        <Widget className="w-full shrink-0 !overflow-visible">
          <Widget.Header>
            <Widget.Title>Текст обращения</Widget.Title>
          </Widget.Header>
          <Widget.Content className="!overflow-visible">
            <span className="whitespace-pre-wrap break-words">
              {detail.message ?? 'Текст обращения отсутствует.'}
            </span>
          </Widget.Content>
        </Widget>

        <Widget className="w-full shrink-0">
          <Widget.Header>
            <Widget.Title>Заявитель</Widget.Title>
          </Widget.Header>
          <Widget.Content className="space-y-4">
            <div className="flex items-center gap-3">
              <Avatar size="lg">
                <Avatar.Fallback>
                  {getCitizenAppealInitials(detail.fio)}
                </Avatar.Fallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate font-medium">{detail.fio}</p>
                <p className="text-muted text-xs">Заявитель</p>
              </div>
            </div>

            <ul className="space-y-2.5 text-sm">
              <li className="flex items-center gap-2.5">
                <Handset className="text-muted size-4 shrink-0" />
                {detail.phone ? (
                  <a
                    className="hover:text-accent hover:underline"
                    href={`tel:${detail.phone}`}
                  >
                    {detail.phone}
                  </a>
                ) : (
                  <span className="text-muted">Не указан</span>
                )}
              </li>
              <li className="flex items-center gap-2.5">
                <Envelope className="text-muted size-4 shrink-0" />
                {detail.email ? (
                  <a
                    className="truncate hover:text-accent hover:underline"
                    href={`mailto:${detail.email}`}
                  >
                    {detail.email}
                  </a>
                ) : (
                  <span className="text-muted">Не указан</span>
                )}
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="text-muted mt-0.5 size-4 shrink-0" />
                <span>
                  {getCitizenAppealCityLabel(detail.city)}, {detail.address}
                </span>
              </li>
            </ul>
          </Widget.Content>
        </Widget>

        <Widget className="w-full shrink-0">
          <Widget.Header>
            <Widget.Title>Файлы</Widget.Title>
          </Widget.Header>
          <Widget.Content>
            <CitizenAppealFiles files={detail.files} />
          </Widget.Content>
        </Widget>

        <Widget className="w-full shrink-0">
          <Widget.Header>
            <Widget.Title>Комментарий администратора</Widget.Title>
          </Widget.Header>
          <Widget.Content className="space-y-3">
            <TextField>
              <TextArea
                rows={6}
                value={adminComment}
                onChange={(event) => setAdminComment(event.target.value)}
                placeholder="Комментарий администратора"
                aria-label="Комментарий администратора"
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
    </div>
  );
}
