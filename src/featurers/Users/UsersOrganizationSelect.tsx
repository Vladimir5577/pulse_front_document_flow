'use client';

import type { Key } from '@heroui/react';
import { Label, ListBox, Select, Spinner } from '@heroui/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { DEFAULT_PAGE } from '@/config';
import { apiFetch } from '@/lib/api';
import { fetchUsersList } from '@/redux/users/usersThunk';
import { setUsersQuery } from '@/redux/users/usersSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  OrganizationListItem,
  OrganizationsListResponse,
} from '@/types/features/organizations';

const ALL_ORGANIZATIONS_KEY = 'all';
const ORGANIZATIONS_FILTER_PAGE_SIZE = 100;

type UsersOrganizationSelectProps = {
  className?: string;
};

export function UsersOrganizationSelect({ className }: UsersOrganizationSelectProps) {
  const dispatch = useAppDispatch();
  const organizationId = useAppSelector((state) => state.users.organizationId);
  const accessToken = useAppSelector((state) => state.auth.accessToken);

  const [organizations, setOrganizations] = useState<OrganizationListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setLoadError(null);

      try {
        const data = await apiFetch<OrganizationsListResponse>(
          `/spa/api/organizations?page=1&page_size=${ORGANIZATIONS_FILTER_PAGE_SIZE}`,
          {
            method: 'GET',
            credentials: 'include',
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );

        if (!cancelled) {
          setOrganizations(data.organizations);
        }
      } catch (e: unknown) {
        if (!cancelled) {
          setLoadError(e instanceof Error ? e.message : 'Не удалось загрузить организации');
          setOrganizations([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  const selectValue: Key | null = useMemo(
    () => (organizationId !== null ? String(organizationId) : ALL_ORGANIZATIONS_KEY),
    [organizationId],
  );

  const handleChange = useCallback(
    (value: Key | null) => {
      const nextOrganizationId =
        value === null || value === ALL_ORGANIZATIONS_KEY ? null : Number(value);

      if (Number.isNaN(nextOrganizationId)) {
        return;
      }

      dispatch(setUsersQuery({ organizationId: nextOrganizationId, page: DEFAULT_PAGE }));
      void dispatch(
        fetchUsersList({ organizationId: nextOrganizationId, page: DEFAULT_PAGE }),
      );
    },
    [dispatch],
  );

  return (
    <Select
      className={className}
      placeholder="Все организации"
      value={selectValue}
      onChange={handleChange}
      isDisabled={loading}
      aria-label="Организация"
    >
      <Label className="sr-only">Организация</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          <ListBox.Item id={ALL_ORGANIZATIONS_KEY} textValue="Все организации">
            Все организации
            <ListBox.ItemIndicator />
          </ListBox.Item>
          {loading ? (
            <ListBox.Item id="loading" textValue="Загрузка…" isDisabled>
              <span className="flex items-center gap-2">
                <Spinner size="sm" color="accent" />
                Загрузка…
              </span>
            </ListBox.Item>
          ) : null}
          {!loading && loadError ? (
            <ListBox.Item id="error" textValue={loadError} isDisabled>
              {loadError}
            </ListBox.Item>
          ) : null}
          {!loading &&
            organizations.map((org) => (
              <ListBox.Item key={org.id} id={String(org.id)} textValue={org.name}>
                {org.name}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
