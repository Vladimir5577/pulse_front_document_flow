'use client';

import { Popover, Spinner } from '@heroui/react';
import { ChevronDown, ChevronRight } from '@gravity-ui/icons';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { DEFAULT_PAGE } from '@/config';
import { apiFetch } from '@/lib/api';
import { fetchUsersList } from '@/redux/users/usersThunk';
import { setUsersQuery } from '@/redux/users/usersSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  OrganizationChild,
  OrganizationListItem,
  OrganizationsListResponse,
  OrganizationViewResponse,
} from '@/types/features/organizations';

const ORGANIZATIONS_FILTER_PAGE_SIZE = 100;
const INDENT_STEP_PX = 16;
const PATH_SEPARATOR = ': ';

type UsersOrganizationSelectProps = {
  className?: string;
  value?: number | null;
  onSelectOrganization?: (organizationId: number | null) => void;
};

function collectNames(
  nodes: OrganizationChild[],
  parentId: number,
  names: Map<number, string>,
  parents: Map<number, number>,
): void {
  for (const node of nodes) {
    names.set(node.id, node.name);
    parents.set(node.id, parentId);
    collectNames(node.childOrganizations, node.id, names, parents);
  }
}

export function UsersOrganizationSelect({
  className,
  value,
  onSelectOrganization,
}: UsersOrganizationSelectProps) {
  const dispatch = useAppDispatch();
  const reduxOrganizationId = useAppSelector((state) => state.users.organizationId);
  const organizationId = value !== undefined ? value : reduxOrganizationId;
  const fallbackOrgName = useAppSelector((state) =>
    organizationId === null
      ? undefined
      : state.users.items.find((user) => user.organization?.id === organizationId)?.organization
        ?.name,
  );
  const accessToken = useAppSelector((state) => state.auth.accessToken);

  const [isOpen, setOpen] = useState(false);
  const [organizations, setOrganizations] = useState<OrganizationListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [orgNames, setOrgNames] = useState<Map<number, string>>(new Map());
  const [orgParents, setOrgParents] = useState<Map<number, number>>(new Map());
  const [rootChildren, setRootChildren] = useState<Record<number, OrganizationChild[]>>({});
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [loadingRootId, setLoadingRootId] = useState<number | null>(null);
  const [childErrors, setChildErrors] = useState<Record<number, string>>({});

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
          setOrgNames((prev) => {
            const next = new Map(prev);
            for (const org of data.organizations) {
              next.set(org.id, org.name);
            }
            return next;
          });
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

  const buildPath = useCallback(
    (id: number): string | null => {
      const segments: string[] = [];
      let currentId: number | undefined = id;
      const guard = new Set<number>();

      while (currentId !== undefined && !guard.has(currentId)) {
        guard.add(currentId);
        const name = orgNames.get(currentId);
        if (name === undefined) {
          return null;
        }
        segments.unshift(name);
        currentId = orgParents.get(currentId);
      }

      return segments.join(PATH_SEPARATOR);
    },
    [orgNames, orgParents],
  );

  const selectOrganization = useCallback(
    (id: number | null) => {
      if (onSelectOrganization) {
        onSelectOrganization(id);
      } else {
        dispatch(setUsersQuery({ organizationId: id, page: DEFAULT_PAGE }));
        void dispatch(fetchUsersList({ organizationId: id, page: DEFAULT_PAGE }));
      }
      setOpen(false);
    },
    [dispatch, onSelectOrganization],
  );

  const loadRootChildren = useCallback(
    async (rootId: number) => {
      setLoadingRootId(rootId);
      setChildErrors((prev) => {
        if (!(rootId in prev)) {
          return prev;
        }
        const next = { ...prev };
        delete next[rootId];
        return next;
      });

      try {
        const data = await apiFetch<OrganizationViewResponse>(
          `/spa/api/organizations/${rootId}`,
          {
            method: 'GET',
            credentials: 'include',
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );

        const children = data.organization.childOrganizations ?? [];
        setRootChildren((prev) => ({ ...prev, [rootId]: children }));
        setOrgNames((prev) => {
          const names = new Map(prev);
          collectNames(children, rootId, names, new Map());
          return names;
        });
        setOrgParents((prev) => {
          const parents = new Map(prev);
          collectNames(children, rootId, new Map(), parents);
          return parents;
        });
      } catch (e: unknown) {
        setChildErrors((prev) => ({
          ...prev,
          [rootId]: e instanceof Error ? e.message : 'Не удалось загрузить филиалы',
        }));
      } finally {
        setLoadingRootId((current) => (current === rootId ? null : current));
      }
    },
    [accessToken],
  );

  const toggleExpand = useCallback(
    (id: number, isRoot: boolean) => {
      setExpanded((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
          if (isRoot && rootChildren[id] === undefined && loadingRootId !== id) {
            void loadRootChildren(id);
          }
        }
        return next;
      });
    },
    [loadRootChildren, loadingRootId, rootChildren],
  );

  const scrollSelectedIntoView = useCallback((node: HTMLButtonElement | null) => {
    if (node !== null) {
      requestAnimationFrame(() => node.scrollIntoView({ block: 'center' }));
    }
  }, []);

  const renderRow = useCallback(
    (id: number, name: string, level: number, hasChildren: boolean, isRoot: boolean) => {
      const isExpanded = expanded.has(id);
      const isRowLoading = isRoot && loadingRootId === id;
      const isSelected = organizationId === id;

      return (
        <div
          key={id}
          className="flex w-full items-center gap-0.5"
          style={{ paddingInlineStart: level * INDENT_STEP_PX }}
        >
          {hasChildren ? (
            <button
              type="button"
              aria-label={isExpanded ? 'Свернуть' : 'Раскрыть'}
              className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted hover:bg-default hover:text-current"
              onClick={() => toggleExpand(id, isRoot)}
            >
              {isRowLoading ? (
                <Spinner size="sm" color="accent" />
              ) : (
                <ChevronRight
                  className={`size-3.5 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                />
              )}
            </button>
          ) : (
            <span className="size-6 shrink-0" aria-hidden />
          )}
          <button
            ref={isSelected ? scrollSelectedIntoView : undefined}
            type="button"
            className={`min-w-0 flex-1 truncate rounded-md px-2 py-1.5 text-left text-sm hover:bg-default ${
              isSelected ? 'bg-default font-medium' : ''
            }`}
            onClick={() => selectOrganization(id)}
          >
            {name}
          </button>
        </div>
      );
    },
    [expanded, loadingRootId, organizationId, selectOrganization, toggleExpand, scrollSelectedIntoView],
  );

  const items = useMemo(() => {
    const out: ReactNode[] = [];

    const walkChild = (node: OrganizationChild, level: number) => {
      const hasChildren = node.childOrganizations.length > 0;
      out.push(renderRow(node.id, node.name, level, hasChildren, false));
      if (hasChildren && expanded.has(node.id)) {
        for (const child of node.childOrganizations) {
          walkChild(child, level + 1);
        }
      }
    };

    for (const root of organizations) {
      const loadedChildren = rootChildren[root.id];
      const hasChildren = loadedChildren === undefined || loadedChildren.length > 0;
      out.push(renderRow(root.id, root.name, 0, hasChildren, true));

      if (expanded.has(root.id)) {
        if (loadedChildren === undefined) {
          if (childErrors[root.id]) {
            out.push(
              <p
                key={`error-${root.id}`}
                className="px-2 py-1 text-xs text-danger"
                style={{ paddingInlineStart: INDENT_STEP_PX + INDENT_STEP_PX }}
              >
                {childErrors[root.id]}
              </p>,
            );
          } else if (loadingRootId === root.id) {
            out.push(
              <p
                key={`loading-${root.id}`}
                className="flex items-center gap-2 px-2 py-1 text-xs text-muted"
                style={{ paddingInlineStart: INDENT_STEP_PX + INDENT_STEP_PX }}
              >
                <Spinner size="sm" color="accent" />
                Загрузка…
              </p>,
            );
          }
        } else if (loadedChildren.length === 0) {
          out.push(
            <p
              key={`empty-${root.id}`}
              className="px-2 py-1 text-xs text-muted"
              style={{ paddingInlineStart: INDENT_STEP_PX + INDENT_STEP_PX }}
            >
              Нет дочерних организаций
            </p>,
          );
        } else {
          for (const child of loadedChildren) {
            walkChild(child, 1);
          }
        }
      }
    }

    return out;
  }, [organizations, rootChildren, expanded, childErrors, loadingRootId, renderRow]);

  const triggerLabel =
    organizationId === null
      ? 'Все организации'
      : (buildPath(organizationId)
        ?? orgNames.get(organizationId)
        ?? fallbackOrgName
        ?? 'Организация');

  return (
    <Popover isOpen={isOpen} onOpenChange={setOpen}>
      <Popover.Trigger>
        <button
          type="button"
          aria-label="Организация"
          style={{ borderColor: 'var(--field-border)' }}
          className={`relative isolate flex min-h-9 w-full items-center justify-between gap-2 rounded-field border bg-field px-3 py-2 text-sm text-field-foreground shadow-field outline-none transition-colors hover:bg-field-hover ${className ?? ''}`}
        >
          <span className="truncate">{triggerLabel}</span>
          <ChevronDown
            className={`size-4 shrink-0 text-field-placeholder transition-transform ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
      </Popover.Trigger>
      <Popover.Content className="w-max min-w-(--trigger-width) max-w-[400px] p-2">
        <Popover.Dialog className="max-h-120 overflow-x-hidden overflow-y-auto p-1">
          <button
            ref={organizationId === null ? scrollSelectedIntoView : undefined}
            type="button"
            className={`w-full truncate rounded-md px-2 py-1.5 text-left text-sm hover:bg-default ${
              organizationId === null ? 'bg-default font-medium' : ''
            }`}
            onClick={() => selectOrganization(null)}
          >
            Все организации
          </button>

          {loading ? (
            <p className="flex items-center gap-2 px-2 py-1.5 text-sm text-muted">
              <Spinner size="sm" color="accent" />
              Загрузка…
            </p>
          ) : null}

          {!loading && loadError ? (
            <p className="px-2 py-1.5 text-sm text-danger">{loadError}</p>
          ) : null}

          {!loading ? items : null}
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
