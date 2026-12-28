'use client';

import { Spinner } from '@heroui/react';
import { Widget } from '@heroui-pro/react';

import { BackLink } from '@/components/BackLink';

interface ReportScreenFallbackProps {
  loading: boolean;
  error: string | null;
  loadingLabel: string;
  emptyMessage: string;
}

export function ReportScreenFallback({
  loading,
  error,
  loadingLabel,
  emptyMessage,
}: ReportScreenFallbackProps) {
  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner aria-label={loadingLabel} color="accent" size="lg" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-2 md:p-6">
      <BackLink href="/analytics-reports" title="Назад к списку отчётов" />
      <Widget className="p-6">
        <p className="text-danger text-sm" role="alert">
          {error ?? emptyMessage}
        </p>
      </Widget>
    </div>
  );
}
