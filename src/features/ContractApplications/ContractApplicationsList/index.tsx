'use client';

import { Widget } from '@heroui-pro/react';
import { useCallback, useEffect } from 'react';

import { Pagination } from '@/components/Pagination';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { contractApplicationFiltersChanged } from '@/redux/contractApplications/contractApplicationsSlice';
import { fetchContractApplicationList } from '@/redux/contractApplications/contractApplicationsThunk';

import { useContractApplicationsPageUrl } from '../hooks/useContractApplicationsPageUrl';
import { ContractApplicationsListFilters } from './ContractApplicationsListFilters';
import { ContractApplicationsListTable } from './ContractApplicationsListTable';

type ContractApplicationsListProps = {
  selectedApplicationId: number | null;
  onSelectApplication: (applicationId: number) => void;
};

export function ContractApplicationsList({
  selectedApplicationId,
  onSelectApplication,
}: ContractApplicationsListProps) {
  const dispatch = useAppDispatch();
  const { pageSize, total, loading, error } = useAppSelector(
    (state) => state.contractApplications,
  );
  const { pageFromUrl, filtersFromUrl, setPageInUrl } =
    useContractApplicationsPageUrl();

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
  const filtersKey = JSON.stringify(filtersFromUrl);

  useEffect(() => {
    const nextFilters = JSON.parse(filtersKey) as typeof filtersFromUrl;
    dispatch(contractApplicationFiltersChanged(nextFilters));
    void dispatch(
      fetchContractApplicationList({ page: pageFromUrl, filters: nextFilters }),
    );
  }, [dispatch, filtersKey, pageFromUrl]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      setPageInUrl(nextPage);
    },
    [setPageInUrl],
  );

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
        <ContractApplicationsListFilters />

        {error ? (
          <p className="text-danger shrink-0 text-sm" role="alert">
            {error}
          </p>
        ) : null}

        <div className="w-full min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          <ContractApplicationsListTable
            selectedApplicationId={selectedApplicationId}
            onSelectApplication={onSelectApplication}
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
