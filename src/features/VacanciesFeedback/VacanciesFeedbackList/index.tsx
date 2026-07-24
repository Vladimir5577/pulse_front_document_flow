'use client';

import { Widget } from '@heroui-pro/react';
import { useCallback } from 'react';

import { Pagination } from '@/components/Pagination';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchVacancyFeedbackList } from '@/redux/vacanciesFeedback/vacanciesFeedbackThunk';

import { VacanciesFeedbackListFilters } from './VacanciesFeedbackListFilters';
import { VacanciesFeedbackListTable } from './VacanciesFeedbackListTable';

type VacanciesFeedbackListProps = {
  selectedFeedbackId: number | null;
  onSelectFeedback: (feedbackId: number) => void;
};

export function VacanciesFeedbackList({
  selectedFeedbackId,
  onSelectFeedback,
}: VacanciesFeedbackListProps) {
  const dispatch = useAppDispatch();
  const { page, pageSize, total, loading, error, items } = useAppSelector(
    (state) => state.vacanciesFeedback,
  );

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));

  const handlePageChange = useCallback(
    (nextPage: number) => {
      void dispatch(fetchVacancyFeedbackList({ page: nextPage }));
    },
    [dispatch],
  );

  return (
    <div className="flex w-full min-w-0 flex-col p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
        <VacanciesFeedbackListFilters />

        {error ? (
          <p className="text-danger shrink-0 text-sm" role="alert">
            {error}
          </p>
        ) : null}

        <div className="w-full min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          <VacanciesFeedbackListTable
            selectedFeedbackId={selectedFeedbackId}
            onSelectFeedback={onSelectFeedback}
          />
        </div>

        {!loading && items.length > 0 ? (
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalItems={total}
            itemsPerPage={pageSize}
            isLoading={loading}
            onPageChange={handlePageChange}
          />
        ) : null}
      </Widget>
    </div>
  );
}
