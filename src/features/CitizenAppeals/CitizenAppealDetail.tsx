'use client';

import {
  ArrowLeft,
  Calendar,
  Clock,
  Copy,
  Envelope,
  Handset,
  MapPin,
  Paperclip,
} from '@gravity-ui/icons';
import { Avatar, Button, Separator, Skeleton, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchCitizenAppealDetail, updateCitizenAppeal } from '@/redux/citizenAppeals/citizenAppealsThunk';

import { CitizenAppealFiles } from './CitizenAppealFiles';
import { CitizenAppealStatusChip } from './CitizenAppealStatusChip';
import { CitizenAppealStatusTracker } from './CitizenAppealStatusTracker';
import { CITIZEN_APPEAL_STATUS_CHOICES } from './constants';
import {
  buildCitizenAppealCopyText,
  getCitizenAppealCityLabel,
  getCitizenAppealInitials,
} from './utils';

interface CitizenAppealDetailProps {
  appealId: number;
}

function CitizenAppealDetailSkeleton() {
  return (
    <div className="space-y-4 p-2 md:p-6" aria-hidden>
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-8 w-44 rounded" />
        <Skeleton className="h-8 w-36 rounded" />
      </div>

      <div className="space-y-5 rounded-xl border border-border p-5">
        <div className="space-y-3">
          <Skeleton className="h-7 w-64 rounded" />
          <Skeleton className="h-4 w-full max-w-md rounded" />
        </div>
        <div className="flex items-center gap-4">
          <Skeleton className="size-9 rounded-full" />
          <Skeleton className="h-0.5 flex-1 rounded-full" />
          <Skeleton className="size-9 rounded-full" />
          <Skeleton className="h-0.5 flex-1 rounded-full" />
          <Skeleton className="size-9 rounded-full" />
        </div>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-56 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function CitizenAppealDetail({ appealId }: CitizenAppealDetailProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { detail, detailLoading, detailError, updateLoading } = useAppSelector((state) => state.citizenAppeals);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canViewAppeals = userRoles.includes('ROLE_CITIZEN_APPEAL') || userRoles.includes('ROLE_ADMIN');

  const [adminComment, setAdminComment] = useState('');
  const [copyPending, setCopyPending] = useState(false);

  useEffect(() => {
    void dispatch(fetchCitizenAppealDetail(appealId));
  }, [dispatch, appealId]);

  useEffect(() => {
    if (detail) {
      setAdminComment(detail.adminComment ?? '');
    }
  }, [detail]);

  const handleStatusChange = useCallback(async (status: string) => {
    try {
      await dispatch(updateCitizenAppeal(appealId, { status }));
      toast.success('Статус обновлён');
    } catch {
      // apiFetch показывает toast
    }
  }, [appealId, dispatch]);

  const handleSaveComment = useCallback(async () => {
    try {
      await dispatch(updateCitizenAppeal(appealId, { adminComment: adminComment.trim() || null }));
      toast.success('Комментарий сохранён');
    } catch {
      // apiFetch показывает toast
    }
  }, [adminComment, appealId, dispatch]);

  const handleCopy = useCallback(async () => {
    if (!detail) {
      return;
    }

    setCopyPending(true);
    try {
      await navigator.clipboard.writeText(buildCitizenAppealCopyText(detail));
      toast.success('Содержимое обращения скопировано');
    } catch {
      toast.error('Не удалось скопировать');
    } finally {
      setCopyPending(false);
    }
  }, [detail]);

  if (!canViewAppeals) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для просмотра обращений граждан.
      </div>
    );
  }

  if (detailLoading && detail === null) {
    return <CitizenAppealDetailSkeleton />;
  }

  if (detailError) {
    return (
      <div className="p-4 text-sm text-danger" role="alert">
        {detailError}
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="p-4 text-sm">
        Обращение не найдено.
      </div>
    );
  }

  return (
    <div className="space-y-4 p-2 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button size="sm" variant="tertiary" onPress={() => router.push('/citizen-appeals')}>
          <ArrowLeft className="size-4" />
          К списку обращений
        </Button>
        <Button size="sm" variant="secondary" isPending={copyPending} onPress={() => void handleCopy()}>
          <Copy className="size-4" />
          Скопировать содержимое
        </Button>
      </div>

      <Widget className="w-full">
        <Widget.Content className="space-y-5 py-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-xl font-semibold">Обращение {detail.publicId}</h1>
              <CitizenAppealStatusChip status={detail.status} statusLabel={detail.statusLabel} size="md" />
            </div>
            <div className="text-muted flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <span>{detail.appealTypeLabel}</span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4" />
                {getCitizenAppealCityLabel(detail.city)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="size-4" />
                {formatDateTimeHumanized(detail.createdAt)}
              </span>
            </div>
          </div>

          <CitizenAppealStatusTracker status={detail.status} className="max-w-xl" />
        </Widget.Content>
      </Widget>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <Widget className="w-full">
            <Widget.Header>
              <Widget.Title>Текст обращения</Widget.Title>
            </Widget.Header>
            <Widget.Content>
              {detail.message ? (
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{detail.message}</p>
              ) : (
                <p className="text-muted text-sm">Текст обращения отсутствует.</p>
              )}
            </Widget.Content>
          </Widget>

          {detail.files.length > 0 ? (
            <Widget className="w-full">
              <Widget.Header>
                <Widget.Title className="inline-flex items-center gap-2">
                  <Paperclip className="text-muted size-4" />
                  Приложения ({detail.files.length})
                </Widget.Title>
              </Widget.Header>
              <Widget.Content>
                <CitizenAppealFiles files={detail.files} />
              </Widget.Content>
            </Widget>
          ) : null}
        </div>

        <div className="space-y-4 xl:sticky xl:top-4">
          <Widget className="w-full">
            <Widget.Header>
              <Widget.Title>Заявитель</Widget.Title>
            </Widget.Header>
            <Widget.Content>
              <div className="flex items-center gap-3">
                <Avatar size="lg">
                  <Avatar.Fallback>{getCitizenAppealInitials(detail.fio)}</Avatar.Fallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate font-medium">{detail.fio}</p>
                  <p className="text-muted text-xs">Заявитель</p>
                </div>
              </div>

              <Separator className="my-4" />

              <ul className="space-y-2.5 text-sm">
                <li className="flex items-center gap-2.5">
                  <Handset className="text-muted size-4 shrink-0" />
                  {detail.phone ? (
                    <a className="hover:text-accent hover:underline" href={`tel:${detail.phone}`}>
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
                <li className="flex items-center gap-2.5">
                  <Clock className="text-muted size-4 shrink-0" />
                  <span className="text-muted">
                    Обновлено: {formatDateTimeHumanized(detail.updatedAt)}
                  </span>
                </li>
              </ul>
            </Widget.Content>
          </Widget>

          <Widget className="w-full">
            <Widget.Header>
              <Widget.Title>Обработка обращения</Widget.Title>
            </Widget.Header>
            <Widget.Content className="space-y-4">
              <div className="flex flex-col gap-2">
                {CITIZEN_APPEAL_STATUS_CHOICES.map((choice) => {
                  const isActive = detail.status === choice.value;

                  return (
                    <Button
                      key={choice.value}
                      size="sm"
                      variant={isActive ? 'primary' : 'secondary'}
                      className="justify-start"
                      isPending={updateLoading}
                      isDisabled={isActive}
                      onPress={() => void handleStatusChange(choice.value)}
                    >
                      {choice.label}
                    </Button>
                  );
                })}
              </div>

              <Separator />

              <div className="space-y-3">
                <TextField>
                  <TextArea
                    rows={4}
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
              </div>
            </Widget.Content>
          </Widget>
        </div>
      </div>
    </div>
  );
}
