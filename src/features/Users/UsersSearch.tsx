'use client';

import { SearchField } from '@heroui/react';
import { useEffect, useRef, useState } from 'react';

import { DEFAULT_PAGE } from '@/config';
import { fetchUsersList } from '@/redux/users/usersThunk';
import { setUsersQuery } from '@/redux/users/usersSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

const SEARCH_DEBOUNCE_MS = 400;

type UsersSearchProps = {
  className?: string;
  value?: string;
  onSearchChange?: (search: string) => void;
};

export function UsersSearch({ className, value, onSearchChange }: UsersSearchProps) {
  const dispatch = useAppDispatch();
  const reduxSearch = useAppSelector((state) => state.users.search);
  const committedSearch = value !== undefined ? value : reduxSearch;
  // Draft — источник правды при вводе; не синкаем из Redux (иначе mid-flight setUsersQuery/fetched съедает буквы).
  const [searchDraft, setSearchDraft] = useState(committedSearch);
  const lastSentRef = useRef<string | null>(null);
  const prevExternalValueRef = useRef(value);

  useEffect(() => {
    if (value === undefined || value === prevExternalValueRef.current) {
      return;
    }
    prevExternalValueRef.current = value;
    // Игнорируем эхо собственного debounce-коммита; синкаем только внешнее изменение URL (Back/Forward).
    if (lastSentRef.current !== null && value === lastSentRef.current.trim()) {
      lastSentRef.current = null;
      return;
    }
    lastSentRef.current = null;
    setSearchDraft(value);
  }, [value]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (onSearchChange) {
        if (searchDraft.trim() === committedSearch.trim()) {
          return;
        }
        lastSentRef.current = searchDraft;
        onSearchChange(searchDraft);
        return;
      }

      if (searchDraft === committedSearch) {
        return;
      }

      dispatch(setUsersQuery({ search: searchDraft, page: DEFAULT_PAGE }));
      void dispatch(fetchUsersList({ search: searchDraft, page: DEFAULT_PAGE }));
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [committedSearch, dispatch, onSearchChange, searchDraft]);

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
