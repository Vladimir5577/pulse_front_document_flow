'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  DOCUMENTS_FILTER_DEBOUNCE_MS,
  shouldApplyTextFilter,
} from '@/features/DocumentsFlow/documentsFlowFilters';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  applyBoardArchiveFilters,
  fetchBoardArchive,
} from '@/redux/projects/projectsThunkArchive';
import type { BoardArchiveFilters } from '@/types/features/projects';

export function useArchiveAutoFilter(projectId: number, boardId: number) {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => state.projects.archiveView.filters);
  const [titleDraft, setTitleDraft] = useState(filters.title);
  const [descriptionDraft, setDescriptionDraft] = useState(filters.description);
  const isInitialMount = useRef(true);

  const applyFilters = useCallback(
    (nextFilters: BoardArchiveFilters) => {
      dispatch(applyBoardArchiveFilters(nextFilters));
      void dispatch(
        fetchBoardArchive({
          projectId,
          boardId,
          page: 1,
          filters: nextFilters,
        }),
      );
    },
    [boardId, dispatch, projectId],
  );

  useEffect(() => {
    setTitleDraft(filters.title);
  }, [filters.title]);

  useEffect(() => {
    setDescriptionDraft(filters.description);
  }, [filters.description]);

  useEffect(() => {
    if (isInitialMount.current) {
      return;
    }

    if (!shouldApplyTextFilter(titleDraft)) {
      return;
    }

    if (titleDraft === filters.title) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      applyFilters({ ...filters, title: titleDraft });
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [applyFilters, filters, titleDraft]);

  useEffect(() => {
    if (isInitialMount.current) {
      return;
    }

    if (!shouldApplyTextFilter(descriptionDraft)) {
      return;
    }

    if (descriptionDraft === filters.description) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      applyFilters({ ...filters, description: descriptionDraft });
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [applyFilters, filters, descriptionDraft]);

  useEffect(() => {
    isInitialMount.current = false;
  }, []);

  const handleDateFromChange = useCallback(
    (value: string) => {
      applyFilters({ ...filters, dateFrom: value });
    },
    [applyFilters, filters],
  );

  const handleDateToChange = useCallback(
    (value: string) => {
      applyFilters({ ...filters, dateTo: value });
    },
    [applyFilters, filters],
  );

  return {
    titleDraft,
    setTitleDraft,
    descriptionDraft,
    setDescriptionDraft,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    handleDateFromChange,
    handleDateToChange,
  };
}
