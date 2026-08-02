'use client';

import { ArrowLeft, Envelope, Handset } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, type ReactNode } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { toast } from '@/components/Toast';
import { cn, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetVacancyDetail } from '@/redux/vacancies/vacancySlice';
import { fetchVacancyDetail, publishVacancy } from '@/redux/vacancies/vacancyThunk';

import { VacancyPublishedChip } from './components/VacancyPublishedChip';

type VacancyDetailPanelProps = {
  vacancyId: number;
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

export function VacancyDetailPanel({
  vacancyId,
  flushTop = false,
  onBack,
  detailPanelToggle,
}: VacancyDetailPanelProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { detail, detailLoading, detailError, publishLoading } = useAppSelector(
    (state) => state.vacancies,
  );

  useEffect(() => {
    void dispatch(fetchVacancyDetail(vacancyId));
  }, [dispatch, vacancyId]);

  useEffect(() => {
    return () => {
      dispatch(resetVacancyDetail());
    };
  }, [dispatch]);

  const handlePublishToggle = useCallback(async () => {
    if (!detail || detail.id !== vacancyId) return;

    try {
      await dispatch(publishVacancy(vacancyId, !detail.isPublished));
      toast.success(detail.isPublished ? 'Вакансия скрыта' : 'Вакансия опубликована');
    } catch {
      // apiFetch toast
    }
  }, [detail, dispatch, vacancyId]);

  const detailMatches = detail?.id === vacancyId;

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
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="tertiary"
              onPress={() => router.push(`/vacancies/${vacancyId}/edit`)}
            >
              Редактировать
            </Button>
            <Button
              size="sm"
              variant={detail.isPublished ? 'tertiary' : 'primary'}
              className={
                detail.isPublished
                  ? undefined
                  : 'bg-success text-white hover:bg-success/90'
              }
              isPending={publishLoading}
              onPress={() => void handlePublishToggle()}
            >
              {detail.isPublished ? 'Скрыть вакансию' : 'Опубликовать'}
            </Button>
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex min-w-0 flex-wrap items-center mt-2 gap-2">
            <h1 className="text-foreground min-w-0 truncate text-lg font-semibold">
              {detail.id}. {detail.title}
            </h1>
          </div>
          <p className="text-muted text-sm break-words">
            {detail.city.label}
            {' · '}
            {detail.employmentType.label}
            {' · '}
            {formatDateTimeHumanized(detail.createdAt)}
          </p>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-2 py-3 md:px-6">
        <Widget className="w-full shrink-0 !overflow-visible">
          <Widget.Header>
            <Widget.Title>Основная информация</Widget.Title>
          </Widget.Header>
          <Widget.Content className="!overflow-visible">
            <InfoRow
              label="Статус"
              value={<VacancyPublishedChip isPublished={detail.isPublished} />}
            />
            <InfoRow label="Зарплата" value={detail.salary ?? '—'} />
            <InfoRow label="Город" value={detail.city.label} />
            <InfoRow label="Занятость" value={detail.employmentType.label} />
            <InfoRow label="График" value={detail.schedule.label} />
            <InfoRow label="Опыт" value={detail.experience.label} />
            <InfoRow
              label="Создана"
              value={formatDateTimeHumanized(detail.createdAt)}
            />
            <InfoRow
              label="Обновлена"
              value={formatDateTimeHumanized(detail.updatedAt)}
            />
          </Widget.Content>
        </Widget>

        {(detail.contactPhone || detail.contactEmail) ? (
          <Widget className="w-full shrink-0">
            <Widget.Header>
              <Widget.Title>Контакты</Widget.Title>
            </Widget.Header>
            <Widget.Content>
              <ul className="space-y-2.5 text-sm">
                {detail.contactPhone ? (
                  <li className="flex items-center gap-2.5">
                    <Handset className="text-muted size-4 shrink-0" />
                    <a
                      className="hover:text-accent hover:underline"
                      href={`tel:${detail.contactPhone}`}
                    >
                      {detail.contactPhone}
                    </a>
                  </li>
                ) : null}
                {detail.contactEmail ? (
                  <li className="flex items-center gap-2.5">
                    <Envelope className="text-muted size-4 shrink-0" />
                    <a
                      className="truncate hover:text-accent hover:underline"
                      href={`mailto:${detail.contactEmail}`}
                    >
                      {detail.contactEmail}
                    </a>
                  </li>
                ) : null}
              </ul>
            </Widget.Content>
          </Widget>
        ) : null}

        {detail.shortDescription ? (
          <Widget className="w-full shrink-0">
            <Widget.Header>
              <Widget.Title>Краткое описание</Widget.Title>
            </Widget.Header>
            <Widget.Content>
              <p className="text-sm whitespace-pre-wrap">{detail.shortDescription}</p>
            </Widget.Content>
          </Widget>
        ) : null}

        {detail.bodyBlocks.map((block) => (
          <Widget key={block.type.value} className="w-full shrink-0">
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
    </div>
  );
}
