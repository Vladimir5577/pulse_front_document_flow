'use client';

import { Button, Chip, Spinner } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect } from 'react';

import { toast } from '@/components/Toast';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchVacancyDetail, publishVacancy } from '@/redux/vacancies/vacancyThunk';

interface VacancyDetailProps {
  vacancyId: number;
}

export function VacancyDetail({ vacancyId }: VacancyDetailProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { detail, detailLoading, detailError, publishLoading } = useAppSelector((state) => state.vacancies);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canManageVacancies = userRoles.includes('ROLE_HR') || userRoles.includes('ROLE_ADMIN');

  useEffect(() => {
    void dispatch(fetchVacancyDetail(vacancyId));
  }, [dispatch, vacancyId]);

  const handlePublishToggle = useCallback(async () => {
    if (!detail) {
      return;
    }

    try {
      await dispatch(publishVacancy(vacancyId, !detail.isPublished));
      toast.success(detail.isPublished ? 'Вакансия скрыта' : 'Вакансия опубликована');
    } catch {
      // Ошибка уже обрабатывается apiFetch
    }
  }, [detail, dispatch, vacancyId]);

  if (!canManageVacancies) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для просмотра вакансий.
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
        Вакансия не найдена.
      </div>
    );
  }

  return (
    <div className="space-y-4 p-2 md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onPress={() => router.push('/vacancies')}>
          Назад к списку
        </Button>
        <Button size="sm" variant="primary" onPress={() => router.push(`/vacancies/${vacancyId}/edit`)}>
          Редактировать
        </Button>
      </div>

      <h1 className="text-xl font-semibold">{detail.title}</h1>

      <Widget className="w-full">
        <Widget.Header>
          <Widget.Title>Публикация</Widget.Title>
        </Widget.Header>
        <Widget.Content>
          <Button
            variant={detail.isPublished ? 'secondary' : 'primary'}
            isPending={publishLoading}
            onPress={() => void handlePublishToggle()}
          >
            {detail.isPublished ? 'Скрыть вакансию' : 'Опубликовать вакансию'}
          </Button>
        </Widget.Content>
      </Widget>

      <Widget className="w-full">
        <Widget.Header>
          <Widget.Title>Основная информация</Widget.Title>
        </Widget.Header>
        <Widget.Content>
          <dl className="grid gap-3 sm:grid-cols-[180px_1fr]">
            <dt className="text-muted text-sm">Статус</dt>
            <dd>
              <Chip size="sm" color={detail.isPublished ? 'success' : 'default'} variant="soft">
                {detail.isPublished ? 'Опубликована' : 'Скрыта'}
              </Chip>
            </dd>

            <dt className="text-muted text-sm">Зарплата</dt>
            <dd>{detail.salary ?? '—'}</dd>

            <dt className="text-muted text-sm">Город</dt>
            <dd>{detail.city.label}</dd>

            <dt className="text-muted text-sm">Занятость</dt>
            <dd>{detail.employmentType.label}</dd>

            <dt className="text-muted text-sm">График</dt>
            <dd>{detail.schedule.label}</dd>

            <dt className="text-muted text-sm">Опыт</dt>
            <dd>{detail.experience.label}</dd>

            {detail.contactPhone ? (
              <>
                <dt className="text-muted text-sm">Телефон</dt>
                <dd>{detail.contactPhone}</dd>
              </>
            ) : null}

            {detail.contactEmail ? (
              <>
                <dt className="text-muted text-sm">Email</dt>
                <dd>{detail.contactEmail}</dd>
              </>
            ) : null}

            <dt className="text-muted text-sm">Создана</dt>
            <dd>{formatDateTimeHumanized(detail.createdAt)}</dd>

            <dt className="text-muted text-sm">Обновлена</dt>
            <dd>{formatDateTimeHumanized(detail.updatedAt)}</dd>
          </dl>
        </Widget.Content>
      </Widget>

      {detail.shortDescription ? (
        <Widget className="w-full">
          <Widget.Header>
            <Widget.Title>Краткое описание</Widget.Title>
          </Widget.Header>
          <Widget.Content>
            <p className="text-sm whitespace-pre-wrap">{detail.shortDescription}</p>
          </Widget.Content>
        </Widget>
      ) : null}

      {detail.bodyBlocks.map((block) => (
        <Widget key={block.type.value} className="w-full">
          <Widget.Header>
            <Widget.Title>{block.type.label}</Widget.Title>
          </Widget.Header>
          <Widget.Content>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {block.items.map((item, index) => (
                <li key={`${block.type.value}-${index}`}>{item}</li>
              ))}
            </ul>
          </Widget.Content>
        </Widget>
      ))}
    </div>
  );
}
