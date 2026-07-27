'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

type CitizenAppealRedirectProps = {
  appealId: number;
};

export function CitizenAppealRedirect({ appealId }: CitizenAppealRedirectProps) {
  const router = useRouter();

  useEffect(() => {
    router.replace(`/citizen-appeals?appeal=${appealId}`);
  }, [appealId, router]);

  return null;
}
