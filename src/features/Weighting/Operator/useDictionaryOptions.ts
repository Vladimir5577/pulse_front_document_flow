'use client';

import { useEffect, useState } from 'react';

import { apiFetch } from '@/lib/api';
import { useAppSelector } from '@/redux/hooks';
import type { WeighingDictionaryListResponse } from '@/types/features/weighing';

export interface DictionaryOption {
  value: string;
  label: string;
}

/** Загружает до 200 записей справочника для выпадающего списка. */
export function useDictionaryOptions(code: string) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [options, setOptions] = useState<DictionaryOption[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);

    apiFetch<WeighingDictionaryListResponse>(
      `/spa/api/weighing/dictionaries/${code}?page=1&pageSize=200`,
      {
        method: 'GET',
        credentials: 'include',
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      },
    )
      .then((data) => {
        if (!active) {
          return;
        }
        setOptions(
          data.items.map((item) => ({
            value: String(item.id),
            label: String(item.name ?? `#${item.id}`),
          })),
        );
      })
      .catch(() => {
        if (active) {
          setOptions([]);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [code, accessToken]);

  return { options, loading };
}
