'use client';

import { useEffect, useState } from 'react';

import {
  DOCUMENTS_FILTER_DEBOUNCE_MS,
  shouldApplyTextFilter,
} from '@/features/DocumentsFlow/documentsFlowFilters';
import { apiFetch } from '@/lib/api';
import { useAppSelector } from '@/redux/hooks';
import type { TaskCollaborant, TaskCollaborantsResponse } from '@/types/features/tasks';
import { TASKS_COLLABORANTS_PAGE_SIZE } from '@/types/features/tasks';

export function collaborantName(user: TaskCollaborant): string {
  return [user.lastname, user.firstname].map((part) => part?.trim()).filter(Boolean).join(' ') || user.login;
}

export function useTaskCollaborants(enabled: boolean) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<TaskCollaborant[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!shouldApplyTextFilter(searchDraft)) return;
    const timeoutId = window.setTimeout(() => {
      setSearch(searchDraft.trim());
      setPage(1);
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);
    return () => window.clearTimeout(timeoutId);
  }, [searchDraft]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (page > 1) params.set('page', String(page));
    params.set('page_size', String(TASKS_COLLABORANTS_PAGE_SIZE));
    void apiFetch<TaskCollaborantsResponse>(`/spa/api/kanban/tasks/collaborants?${params}`, {
      method: 'GET',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((data) => {
        if (cancelled) return;
        const next = data.items ?? [];
        setItems((prev) => {
          if (page === 1) return next;
          const seen = new Set(prev.map((user) => user.id));
          return [...prev, ...next.filter((user) => !seen.has(user.id))];
        });
        setTotal(data.total ?? 0);
      })
      .catch(() => {
        if (!cancelled && page === 1) {
          setItems([]);
          setTotal(0);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, enabled, page, search]);

  return {
    items,
    total,
    loading,
    searchDraft,
    setSearchDraft,
    canLoadMore: items.length < total,
    loadMore: () => {
      if (loading || items.length >= total) return;
      setPage((current) => current + 1);
    },
  };
}
