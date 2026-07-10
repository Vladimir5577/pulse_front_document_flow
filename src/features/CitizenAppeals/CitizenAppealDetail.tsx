'use client';

import { Button, Chip, Spinner, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchCitizenAppealDetail, updateCitizenAppeal } from '@/redux/citizenAppeals/citizenAppealsThunk';

import { CitizenAppealFiles } from './CitizenAppealFiles';
import { CITIZEN_APPEAL_STATUS_CHOICES } from './constants';
import { downloadCitizenAppealPdf } from './citizenAppealFileUtils';
import { buildCitizenAppealCopyText, getCitizenAppealStatusColor } from './utils';

interface CitizenAppealDetailProps {
  appealId: number;
}

export function CitizenAppealDetail({ appealId }: CitizenAppealDetailProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { detail, detailLoading, detailError, updateLoading } = useAppSelector((state) => state.citizenAppeals);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canViewAppeals = userRoles.includes('ROLE_CITIZEN_APPEAL') || userRoles.includes('ROLE_ADMIN');

  const [adminComment, setAdminComment] = useState('');
  const [copyPending, setCopyPending] = useState(false);
  const [pdfPending, setPdfPending] = useState(false);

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

  const handleDownloadPdf = useCallback(async () => {
    if (!detail) {
      return;
    }

    setPdfPending(true);
    try {
      await downloadCitizenAppealPdf(detail.id, detail.publicId);
    } catch {
      // apiFetch показывает toast
    } finally {
      setPdfPending(false);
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
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" color="accent" />
      </div>
    );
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
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onPress={() => router.push('/citizen-appeals')}>
          Назад к списку
        </Button>
        <Button size="sm" variant="secondary" isPending={copyPending} onPress={() => void handleCopy()}>
          Скопировать содержимое
        </Button>
        <Button size="sm" variant="primary" isPending={pdfPending} onPress={() => void handleDownloadPdf()}>
          Скачать PDF
        </Button>
      </div>

      <h1 className="text-xl font-semibold">Обращение {detail.publicId}</h1>

      <Widget className="w-full">
        <Widget.Header>
          <Widget.Title>Данные заявителя</Widget.Title>
        </Widget.Header>
        <Widget.Content>
          <dl className="grid gap-3 sm:grid-cols-[180px_1fr]">
            <dt className="text-muted text-sm">ФИО</dt>
            <dd>{detail.fio}</dd>

            <dt className="text-muted text-sm">Телефон</dt>
            <dd>{detail.phone ?? '—'}</dd>

            <dt className="text-muted text-sm">Email</dt>
            <dd>{detail.email ?? '—'}</dd>
          </dl>
        </Widget.Content>
      </Widget>

      <Widget className="w-full">
        <Widget.Header>
          <Widget.Title>Обращение</Widget.Title>
        </Widget.Header>
        <Widget.Content>
          <dl className="grid gap-3 sm:grid-cols-[180px_1fr]">
            <dt className="text-muted text-sm">Статус</dt>
            <dd>
              <Chip size="sm" color={getCitizenAppealStatusColor(detail.status.value)} variant="soft">
                {detail.status.label}
              </Chip>
            </dd>

            <dt className="text-muted text-sm">Тип обращения</dt>
            <dd>{detail.appealType.label}</dd>

            <dt className="text-muted text-sm">Город</dt>
            <dd>{detail.city.label}</dd>

            <dt className="text-muted text-sm">Адрес</dt>
            <dd>{detail.address}</dd>

            <dt className="text-muted text-sm">Дата подачи</dt>
            <dd>{formatDateTimeHumanized(detail.createdAt)}</dd>

            {detail.message ? (
              <>
                <dt className="text-muted text-sm">Текст обращения</dt>
                <dd>
                  <div className="bg-muted rounded-lg border p-3 text-sm whitespace-pre-wrap">
                    {detail.message}
                  </div>
                </dd>
              </>
            ) : null}

            {detail.adminComment ? (
              <>
                <dt className="text-muted text-sm">Комментарий администратора</dt>
                <dd>
                  <div className="bg-muted rounded-lg border p-3 text-sm whitespace-pre-wrap">
                    {detail.adminComment}
                  </div>
                </dd>
              </>
            ) : null}
          </dl>
        </Widget.Content>
      </Widget>

      {detail.files.length > 0 ? (
        <Widget className="w-full">
          <Widget.Header>
            <Widget.Title>Прикреплённые файлы ({detail.files.length})</Widget.Title>
          </Widget.Header>
          <Widget.Content>
            <CitizenAppealFiles files={detail.files} />
          </Widget.Content>
        </Widget>
      ) : null}

      <Widget className="w-full">
        <Widget.Header>
          <Widget.Title>Изменить статус</Widget.Title>
        </Widget.Header>
        <Widget.Content>
          <div className="flex flex-wrap gap-2">
            {CITIZEN_APPEAL_STATUS_CHOICES.map((choice) => (
              <Button
                key={choice.value}
                size="sm"
                variant={detail.status.value === choice.value ? 'primary' : 'secondary'}
                isPending={updateLoading}
                onPress={() => void handleStatusChange(choice.value)}
              >
                {choice.label}
              </Button>
            ))}
          </div>
        </Widget.Content>
      </Widget>

      <Widget className="w-full">
        <Widget.Header>
          <Widget.Title>Комментарий администратора</Widget.Title>
        </Widget.Header>
        <Widget.Content className="space-y-3">
          <TextField>
            <TextArea
              rows={4}
              value={adminComment}
              onChange={(event) => setAdminComment(event.target.value)}
              placeholder="Введите комментарий"
            />
          </TextField>
          <Button variant="primary" isPending={updateLoading} onPress={() => void handleSaveComment()}>
            Сохранить
          </Button>
        </Widget.Content>
      </Widget>
    </div>
  );
}
