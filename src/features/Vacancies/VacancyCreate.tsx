'use client';

import { useRouter } from 'next/navigation';
import { useCallback } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { createVacancy } from '@/redux/vacancies/vacancyThunk';
import type { VacancyPayload } from '@/types/features/vacancies';

import { VacancyForm } from './VacancyForm';

export function VacancyCreate() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { createLoading, createError } = useAppSelector((state) => state.vacancies);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canManageVacancies = userRoles.includes('ROLE_HR') || userRoles.includes('ROLE_ADMIN');

  const handleSubmit = useCallback(async (payload: VacancyPayload) => {
    const created = await dispatch(createVacancy(payload));
    toast.success('Вакансия создана');
    router.push(`/vacancies/${created.id}`);
  }, [dispatch, router]);

  if (!canManageVacancies) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для создания вакансий.
      </div>
    );
  }

  return (
    <div className="space-y-4 p-2 md:p-6">
      <h1 className="text-xl font-semibold">Новая вакансия</h1>
      <VacancyForm
        submitLabel="Создать"
        loading={createLoading}
        error={createError}
        onSubmit={handleSubmit}
        onCancel={() => router.push('/vacancies')}
      />
    </div>
  );
}
