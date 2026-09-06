'use client';

import type { Key, Selection } from '@heroui/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useAppDispatch } from '@/redux/hooks';
import {
  fetchOrganizationUsersForDocument,
  searchDocumentUsers,
} from '@/redux/documentsFlow/documentsFlowThunk';
import type { DocumentUserBriefDto } from '@/types/features/documentsFlow';

import { findFirstOrgTreeItemId, type OrgTreeItem } from './organizationTree';

const SEARCH_DEBOUNCE_MS = 400;
const MIN_SEARCH_LENGTH = 2;

type UseDocumentUserPickerOptions = {
  users: DocumentUserBriefDto[];
  onChange: (users: DocumentUserBriefDto[]) => void;
  defaultOrgId: number | null;
  isActive: boolean;
  orgTreeItems: OrgTreeItem[];
  excludedUsers?: DocumentUserBriefDto[];
};

const EMPTY_USERS: DocumentUserBriefDto[] = [];

export function useDocumentUserPicker({
  users,
  onChange,
  defaultOrgId,
  isActive,
  orgTreeItems,
  excludedUsers = EMPTY_USERS,
}: UseDocumentUserPickerOptions) {
  const dispatch = useAppDispatch();

  const [selectedOrgKey, setSelectedOrgKey] = useState<Key | null>(null);
  const [orgUsers, setOrgUsers] = useState<DocumentUserBriefDto[]>([]);
  const [searchUsers, setSearchUsers] = useState<DocumentUserBriefDto[]>([]);
  const [userSearchDraft, setUserSearchDraft] = useState('');
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingSearch, setLoadingSearch] = useState(false);

  const selectedMap = useMemo(() => {
    const map: Record<number, DocumentUserBriefDto> = {};
    for (const user of users) {
      map[user.id] = user;
    }
    return map;
  }, [users]);

  const activeOrgId = useMemo(() => {
    if (selectedOrgKey !== null) {
      const parsed = Number(selectedOrgKey);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
    return defaultOrgId;
  }, [defaultOrgId, selectedOrgKey]);

  useEffect(() => {
    if (!isActive) return;

    if (selectedOrgKey !== null) return;

    if (defaultOrgId !== null) {
      setSelectedOrgKey(String(defaultOrgId));
      return;
    }

    const firstOrgId = findFirstOrgTreeItemId(orgTreeItems);
    if (firstOrgId) {
      setSelectedOrgKey(firstOrgId);
    }
  }, [defaultOrgId, isActive, orgTreeItems, selectedOrgKey]);

  useEffect(() => {
    if (!isActive || activeOrgId === null) {
      setOrgUsers([]);
      return;
    }

    let cancelled = false;
    setLoadingUsers(true);

    void dispatch(fetchOrganizationUsersForDocument(activeOrgId))
      .then((data) => {
        if (!cancelled) {
          setOrgUsers(data.users);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setOrgUsers([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingUsers(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeOrgId, dispatch, isActive]);

  useEffect(() => {
    if (!isActive) return;

    const trimmed = userSearchDraft.trim();
    if (trimmed.length < MIN_SEARCH_LENGTH) {
      setSearchUsers([]);
      return;
    }

    // Debounce снимает только ещё не стартовавший таймер. Уже ушедший запрос
    // ответит и после смены строки — по «ив» позже, чем по «иванов», — и без
    // этого флага затёр бы актуальный список чужими сотрудниками.
    let cancelled = false;

    const timeoutId = window.setTimeout(() => {
      setLoadingSearch(true);
      void dispatch(searchDocumentUsers(trimmed))
        .then((data) => {
          if (!cancelled) {
            setSearchUsers(data.users);
          }
        })
        .catch(() => {
          // Без catch отказ API уходил в unhandledrejection: apiFetch уже показал тост.
          if (!cancelled) {
            setSearchUsers([]);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setLoadingSearch(false);
          }
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [dispatch, isActive, userSearchDraft]);

  const isSearchMode = userSearchDraft.trim().length >= MIN_SEARCH_LENGTH;
  const displayedUsers = isSearchMode ? searchUsers : orgUsers;

  const updateSelectedMap = useCallback(
    (nextMap: Record<number, DocumentUserBriefDto>) => {
      onChange(Object.values(nextMap));
    },
    [onChange],
  );

  const removeUser = useCallback(
    (userId: number) => {
      const nextMap = { ...selectedMap };
      delete nextMap[userId];
      updateSelectedMap(nextMap);
    },
    [selectedMap, updateSelectedMap],
  );

  // Один пользователь не может быть одновременно исполнителем и получателем:
  // уже занятые в другом блоке недоступны, кроме тех, что выбраны здесь (иначе их не снять).
  const disabledKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const user of excludedUsers) {
      if (!selectedMap[user.id]) keys.add(String(user.id));
    }
    return keys;
  }, [excludedUsers, selectedMap]);

  const handleEmployeeSelectionChange = useCallback(
    (keys: Selection) => {
      const nextKeys =
        keys === 'all'
          ? new Set(displayedUsers.map((user) => String(user.id)))
          : new Set(keys as Set<string>);

      const nextMap = { ...selectedMap };

      for (const user of displayedUsers) {
        const key = String(user.id);
        if (nextKeys.has(key) && !disabledKeys.has(key)) {
          nextMap[user.id] = user;
        } else {
          delete nextMap[user.id];
        }
      }

      updateSelectedMap(nextMap);
    },
    [disabledKeys, displayedUsers, selectedMap, updateSelectedMap],
  );

  const employeeSelectedKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const user of displayedUsers) {
      if (selectedMap[user.id]) {
        keys.add(String(user.id));
      }
    }
    return keys;
  }, [displayedUsers, selectedMap]);

  return {
    activeOrgId,
    disabledKeys,
    displayedUsers,
    employeeSelectedKeys,
    handleEmployeeSelectionChange,
    isSearchMode,
    loadingSearch,
    loadingUsers,
    removeUser,
    selectedList: users,
    selectedOrgKey,
    setSelectedOrgKey,
    setUserSearchDraft,
    userSearchDraft,
  };
}
