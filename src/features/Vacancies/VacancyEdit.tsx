'use client';

import { Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchVacancyDetail, updateVacancy } from '@/redux/vacancies/vacancyThunk';
import type { VacancyPayload } from '@/types/features/vacancies';

import { VacancyForm } from './VacancyForm';

interface VacancyEditProps {
  vacancyId: number;
}

export function VacancyEdit({ vacancyId }: VacancyEditProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { detail, detailLoading, detailError, updateLoading, updateError } = useAppSelector((state) => state.vacancies);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canManageVacancies = userRoles.includes('ROLE_HR') || userRoles.includes('ROLE_ADMIN');

  useEffect(() => {
    void dispatch(fetchVacancyDetail(vacancyId));
  }, [dispatch, vacancyId]);

  const handleSubmit = useCallback(async (payload: VacancyPayload) => {
    await dispatch(updateVacancy(vacancyId, payload));
    toast.success('Изменения сохранены');
    router.push(`/vacancies/${vacancyId}`);
  }, [dispatch, router, vacancyId]);

  if (!canManageVacancies) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для редактирования вакансий.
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
      <h1 className="text-xl font-semibold">Редактирование вакансии</h1>
      <VacancyForm
        initialValue={detail}
        submitLabel="Сохранить"
        loading={updateLoading}
        error={updateError}
        onSubmit={handleSubmit}
        onCancel={() => router.push(`/vacancies/${vacancyId}`)}
      />
    </div>
  );
}
