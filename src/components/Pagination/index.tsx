'use client';

import { Pagination as HeroPagination } from '@heroui/react';
import { useMemo } from 'react';

import { getPaginationPageNumbers } from './getPaginationPageNumbers';

type PaginationProps = {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  isLoading?: boolean;
  onPageChange: (page: number) => void;
  className?: string;
  /** Хвост строки «1–10 из 125», например «Потрачено времени: 1д 1ч». */
  summaryExtra?: string;
};

export function Pagination({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  isLoading = false,
  onPageChange,
  className = 'w-full',
  summaryExtra,
}: PaginationProps) {
  const pageNumbers = useMemo(
    () => getPaginationPageNumbers(currentPage, totalPages),
    [currentPage, totalPages],
  );

  const rangeStart = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const rangeEnd = Math.min(currentPage * itemsPerPage, totalItems);

  return (
    <HeroPagination className={className}>
      <HeroPagination.Summary className={summaryExtra ? undefined : 'hidden sm:block'}>
        {rangeStart}–{rangeEnd} из {totalItems}
        {summaryExtra ? `, ${summaryExtra}` : null}
      </HeroPagination.Summary>
      <HeroPagination.Content className="justify-end">
        <HeroPagination.Item>
          <HeroPagination.Previous
            isDisabled={currentPage <= 1 || isLoading}
            onPress={() => onPageChange(currentPage - 1)}
          >
            <HeroPagination.PreviousIcon />
          </HeroPagination.Previous>
        </HeroPagination.Item>
        {pageNumbers.map((pageNumber, index) =>
          pageNumber === 'ellipsis' ? (
            <HeroPagination.Item key={`ellipsis-${index}`}>
              <HeroPagination.Ellipsis />
            </HeroPagination.Item>
          ) : (
            <HeroPagination.Item key={pageNumber}>
              <HeroPagination.Link
                className={pageNumber === currentPage ? 'bg-accent text-accent-foreground' : ''}
                isActive={pageNumber === currentPage}
                isDisabled={isLoading}
                onPress={() => onPageChange(pageNumber)}
              >
                {pageNumber}
              </HeroPagination.Link>
            </HeroPagination.Item>
          ),
        )}
        <HeroPagination.Item>
          <HeroPagination.Next
            isDisabled={currentPage >= totalPages || isLoading}
            onPress={() => onPageChange(currentPage + 1)}
          >
            <HeroPagination.NextIcon />
          </HeroPagination.Next>
        </HeroPagination.Item>
      </HeroPagination.Content>
    </HeroPagination>
  );
}

export default Pagination;
