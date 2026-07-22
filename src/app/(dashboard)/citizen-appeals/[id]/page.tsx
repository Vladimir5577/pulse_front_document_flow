'use client';

import { use } from 'react';

import { CitizenAppealRedirect } from '@/features/CitizenAppeals/CitizenAppealRedirect';

export default function CitizenAppealDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const appealId = Number.parseInt(id, 10);

  if (!Number.isFinite(appealId) || appealId <= 0) {
    return <p className="p-4 text-sm">Некорректный идентификатор обращения</p>;
  }

  return <CitizenAppealRedirect appealId={appealId} />;
}
