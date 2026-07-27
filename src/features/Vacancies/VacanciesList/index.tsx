'use client';

import { Widget } from '@heroui-pro/react';
import { useCallback, useEffect } from 'react';

import { Pagination } from '@/components/Pagination';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchVacancyList } from '@/redux/vacancies/vacancyThunk';

import { useVacanciesPageUrl } from '../hooks/useVacanciesPageUrl';
import { VacanciesListFilters } from './VacanciesListFilters';
import { VacanciesListTable } from './VacanciesListTable';

type VacanciesListProps = {
  selectedVacancyId: number | null;
  onSelectVacancy: (vacancyId: number) => void;
};

export function VacanciesList({
  selectedVacancyId,
  onSelectVacancy,
}: VacanciesListProps) {
  const dispatch = useAppDispatch();
  const { pageSize, total, loading, error } = useAppSelector(
    (state) => state.vacancies,
  );
  const { pageFromUrl, setPageInUrl } = useVacanciesPageUrl();

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
  const detailOpen = selectedVacancyId != null;

  useEffect(() => {
    void dispatch(fetchVacancyList({ page: pageFromUrl }));
  }, [dispatch, pageFromUrl]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      setPageInUrl(nextPage);
    },
    [setPageInUrl],
  );

  return (
    <div
      className={cn(
        'flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:pl-6 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden',
        detailOpen ? 'pr-0' : 'md:pr-6',
      )}
    >
      <Widget
        className={cn(
          'flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden',
          detailOpen && 'rounded-e-none',
        )}
      >
        <VacanciesListFilters />

        {error ? (
          <p className="text-danger shrink-0 text-sm" role="alert">
            {error}
          </p>
        ) : null}

        <div className="w-full min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          <VacanciesListTable
            selectedVacancyId={selectedVacancyId}
            onSelectVacancy={onSelectVacancy}
          />
        </div>

        {totalPages > 1 ? (
          <Pagination
            currentPage={pageFromUrl}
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
