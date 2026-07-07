'use client';

import { use } from 'react';

import { VacancyEdit } from '@/features/Vacancies/VacancyEdit';

export default function VacancyEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const vacancyId = Number.parseInt(id, 10);

  if (!Number.isFinite(vacancyId) || vacancyId <= 0) {
    return <p className="p-4 text-sm">Некорректный идентификатор вакансии</p>;
  }

  return <VacancyEdit vacancyId={vacancyId} />;
}
