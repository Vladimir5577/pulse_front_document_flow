'use client';

import { SearchField } from '@heroui/react';
import { useEffect, useState } from 'react';

import { DEFAULT_PAGE } from '@/config';
import { fetchUsersList } from '@/redux/users/usersThunk';
import { setUsersQuery } from '@/redux/users/usersSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

const SEARCH_DEBOUNCE_MS = 400;

type UsersSearchProps = {
  className?: string;
};

export function UsersSearch({ className }: UsersSearchProps) {
  const dispatch = useAppDispatch();
  const search = useAppSelector((state) => state.users.search);
  // Draft — источник правды при вводе; не синкаем из Redux (иначе mid-flight setUsersQuery/fetched съедает буквы).
  const [searchDraft, setSearchDraft] = useState(search);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (searchDraft === search) {
        return;
      }

      dispatch(setUsersQuery({ search: searchDraft, page: DEFAULT_PAGE }));
      void dispatch(fetchUsersList({ search: searchDraft, page: DEFAULT_PAGE }));
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, search, searchDraft]);

  return (
    <SearchField
      aria-label="Поиск пользователей"
      variant="primary"
      className={className}
      value={searchDraft}
      onChange={setSearchDraft}
    >
      <SearchField.Group className="w-full">
        <SearchField.SearchIcon />
        <SearchField.Input
          className="w-full"
          placeholder="Фамилия, имя, логин, телефон…"
        />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}
