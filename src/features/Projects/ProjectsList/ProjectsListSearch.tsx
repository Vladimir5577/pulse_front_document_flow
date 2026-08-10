'use client';

import { SearchField } from '@heroui/react';
import { useEffect, useState } from 'react';

import { DEFAULT_PAGE } from '@/config';
import { useProjectsListUrl } from '@/features/Projects/ProjectsList/useProjectsListUrl';
import { useAppSelector } from '@/redux/hooks';

const SEARCH_DEBOUNCE_MS = 400;

type ProjectsListSearchProps = {
  className?: string;
};

export function ProjectsListSearch({ className }: ProjectsListSearchProps) {
  const { applyQuery } = useProjectsListUrl();
  const search = useAppSelector((state) => state.projects.list.search);
  const [searchDraft, setSearchDraft] = useState(search);

  useEffect(() => {
    setSearchDraft(search);
  }, [search]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (searchDraft === search) {
        return;
      }

      applyQuery({ search: searchDraft, page: DEFAULT_PAGE });
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [applyQuery, search, searchDraft]);

  return (
    <SearchField
      aria-label="Поиск проектов"
      variant="primary"
      className={className}
      value={searchDraft}
      onChange={setSearchDraft}
    >
      <SearchField.Group className="w-full">
        <SearchField.SearchIcon />
        <SearchField.Input className="w-full" placeholder="Название, описание…" />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}
