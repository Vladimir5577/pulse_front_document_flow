'use client';

import { SearchField } from '@heroui/react';
import { useEffect, useState } from 'react';

import { DEFAULT_PAGE } from '@/config';
import { fetchOrganizationsList } from '@/redux/organizations/organizationsThunk';
import { setOrganizationsQuery } from '@/redux/organizations/organizationsSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

const SEARCH_DEBOUNCE_MS = 400;

type OrganizationsSearchProps = {
  className?: string;
};

export function OrganizationsSearch({ className }: OrganizationsSearchProps) {
  const dispatch = useAppDispatch();
  const search = useAppSelector((state) => state.organizations.search);
  const [searchDraft, setSearchDraft] = useState(search);

  useEffect(() => {
    setSearchDraft(search);
  }, [search]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (searchDraft === search) {
        return;
      }

      dispatch(setOrganizationsQuery({ search: searchDraft, page: DEFAULT_PAGE }));
      void dispatch(fetchOrganizationsList({ search: searchDraft, page: DEFAULT_PAGE }));
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, search, searchDraft]);

  return (
    <SearchField
      aria-label="Поиск организаций"
      variant="primary"
      className={className}
      value={searchDraft}
      onChange={setSearchDraft}
    >
      <SearchField.Group className="w-full">
        <SearchField.SearchIcon />
        <SearchField.Input className="w-full" placeholder="Поиск…" />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}
