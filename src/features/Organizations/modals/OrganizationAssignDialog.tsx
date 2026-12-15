'use client';

import { Folder, Globe } from '@gravity-ui/icons';
import type { Selection } from '@heroui/react';
import { Modal, Spinner } from '@heroui/react';
import { FileTree } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Collection } from 'react-aria-components/Collection';

import { apiFetch } from '@/lib/api';
import { useAppSelector } from '@/redux/hooks';
import type {
  OrganizationChild,
  OrganizationListItem,
  OrganizationsListResponse,
  OrganizationViewResponse,
} from '@/types/features/organizations';

const ROOTS_PAGE_SIZE = 100;
const PATH_SEPARATOR = ' / ';
/** Placeholder, чтобы FileTree показал шеврон до загрузки детей. */
const PENDING_CHILD_ID = '__pending__';

export type OrganizationAssignResult = {
  id: number;
  name: string;
  path: string;
};

type OrgTreeItem = {
  id: string;
  name: string;
  children?: OrgTreeItem[];
};

type OrganizationAssignDialogProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  /** Пункт «Все организации» — для фильтров. */
  allowEmpty?: boolean;
  onAssign: (org: OrganizationAssignResult | null) => void | Promise<void>;
};

function mapChildren(nodes: OrganizationChild[]): OrgTreeItem[] | undefined {
  if (nodes.length === 0) return undefined;

  return nodes.map((node) => ({
    id: String(node.id),
    name: node.name,
    children: mapChildren(node.childOrganizations),
  }));
}

function findPath(items: OrgTreeItem[], targetId: string, trail: string[] = []): string | null {
  for (const item of items) {
    const next = [...trail, item.name];
    if (item.id === targetId) return next.join(PATH_SEPARATOR);
    if (item.children) {
      const found = findPath(item.children, targetId, next);
      if (found) return found;
    }
  }
  return null;
}

function findName(items: OrgTreeItem[], targetId: string): string | null {
  for (const item of items) {
    if (item.id === targetId) return item.name;
    if (item.children) {
      const found = findName(item.children, targetId);
      if (found) return found;
    }
  }
  return null;
}

function setRootChildren(
  items: OrgTreeItem[],
  rootId: string,
  children: OrgTreeItem[] | undefined,
): OrgTreeItem[] {
  return items.map((item) => (item.id === rootId ? { ...item, children } : item));
}

function rootsFromList(organizations: OrganizationListItem[]): OrgTreeItem[] {
  return organizations.map((org) => ({
    id: String(org.id),
    name: org.name,
    // пустой children = лист без шеврона; pending-потомок держит ветку раскрываемой
    children: [{ id: `${org.id}:${PENDING_CHILD_ID}`, name: 'Загрузка…' }],
  }));
}

export function OrganizationAssignDialog({
  isOpen,
  onOpenChange,
  title,
  description,
  allowEmpty = false,
  onAssign,
}: OrganizationAssignDialogProps) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);

  const [items, setItems] = useState<OrgTreeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [expandedKeys, setExpandedKeys] = useState<Selection>(() => new Set());
  const [loadingRootId, setLoadingRootId] = useState<string | null>(null);
  const [isAssigning, setIsAssigning] = useState(false);
  const loadedRootsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    loadedRootsRef.current = new Set();
    setExpandedKeys(new Set());
    setLoadingRootId(null);
    setIsAssigning(false);
    setLoadError(null);
    setLoading(true);

    const loadRoots = async () => {
      try {
        const data = await apiFetch<OrganizationsListResponse>(
          `/spa/api/organizations?page=1&page_size=${ROOTS_PAGE_SIZE}`,
          {
            method: 'GET',
            credentials: 'include',
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );

        if (!cancelled) {
          setItems(rootsFromList(data.organizations));
        }
      } catch (e: unknown) {
        if (!cancelled) {
          setItems([]);
          setLoadError(e instanceof Error ? e.message : 'Не удалось загрузить организации');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadRoots();

    return () => {
      cancelled = true;
    };
  }, [accessToken, isOpen]);

  const loadRootChildren = useCallback(
    async (rootId: string) => {
      if (loadedRootsRef.current.has(rootId) || loadingRootId === rootId) return;

      setLoadingRootId(rootId);

      try {
        const data = await apiFetch<OrganizationViewResponse>(`/spa/api/organizations/${rootId}`, {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        const children = mapChildren(data.organization.childOrganizations ?? []);
        loadedRootsRef.current.add(rootId);
        setItems((prev) => setRootChildren(prev, rootId, children));
      } catch {
        loadedRootsRef.current.delete(rootId);
      } finally {
        setLoadingRootId((current) => (current === rootId ? null : current));
      }
    },
    [accessToken, loadingRootId],
  );

  const handleExpandedChange = useCallback(
    (keys: Selection) => {
      setExpandedKeys(keys);

      if (keys === 'all') return;

      for (const key of keys) {
        const rootId = String(key);
        if (!loadedRootsRef.current.has(rootId)) {
          void loadRootChildren(rootId);
        }
      }
    },
    [loadRootChildren],
  );

  const handleSelect = useCallback(
    async (org: OrganizationAssignResult | null) => {
      if (isAssigning) return;

      setIsAssigning(true);
      try {
        await onAssign(org);
        onOpenChange(false);
      } finally {
        setIsAssigning(false);
      }
    },
    [isAssigning, onAssign, onOpenChange],
  );

  const handleSelectionChange = useCallback(
    (keys: Selection) => {
      if (isAssigning || keys === 'all' || keys.size === 0) return;

      const id = String([...keys][0]);
      if (id.endsWith(`:${PENDING_CHILD_ID}`)) return;

      const name = findName(items, id);
      if (!name) return;

      const path = findPath(items, id) ?? name;
      void handleSelect({ id: Number(id), name, path });
    },
    [handleSelect, isAssigning, items],
  );

  const selectedKeys = useMemo<Selection>(() => new Set(), []);

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" className="max-sm:items-stretch max-sm:p-0">
        <Modal.Dialog className="flex h-[80dvh] w-[96vw] max-w-xl flex-col max-sm:h-dvh max-sm:min-h-dvh max-sm:w-screen max-sm:rounded-none">
          <Modal.CloseTrigger />
          <Modal.Header className="shrink-0">
            <Modal.Heading className="pe-8 text-base">{title}</Modal.Heading>
          </Modal.Header>

          <Modal.Body className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
            {description ? <p className="text-muted shrink-0 text-sm">{description}</p> : null}

            <div className="border-border relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border p-1">
              {allowEmpty ? (
                <button
                  type="button"
                  className="hover:bg-default w-full shrink-0 rounded-md px-2 py-1.5 text-left text-sm"
                  disabled={isAssigning}
                  onClick={() => void handleSelect(null)}
                >
                  Все организации
                </button>
              ) : null}

              {loading ? (
                <div className="text-muted flex flex-1 items-center justify-center gap-2 px-2 py-4 text-sm">
                  <Spinner size="sm" color="accent" />
                  Загрузка организаций…
                </div>
              ) : null}

              {!loading && loadError ? (
                <p className="text-danger px-2 py-4 text-sm" role="alert">
                  {loadError}
                </p>
              ) : null}

              {!loading && !loadError && items.length === 0 ? (
                <p className="text-muted px-2 py-4 text-sm">Нет доступных организаций</p>
              ) : null}

              {!loading && !loadError && items.length > 0 ? (
                <FileTree
                  aria-label="Организации"
                  className="min-h-0 w-full flex-1"
                  expandedKeys={expandedKeys}
                  items={items}
                  selectedKeys={selectedKeys}
                  selectionMode="single"
                  showGuideLines="hover"
                  size="sm"
                  onExpandedChange={handleExpandedChange}
                  onSelectionChange={handleSelectionChange}
                >
                  {function renderItem(node: OrgTreeItem) {
                    const isPending = node.id.endsWith(`:${PENDING_CHILD_ID}`);

                    return (
                      <FileTree.Item
                        icon={
                          isPending ? (
                            <Spinner size="sm" color="accent" />
                          ) : node.children ? (
                            <Folder className="size-4 shrink-0" />
                          ) : (
                            <Globe className="size-4 shrink-0" />
                          )
                        }
                        id={node.id}
                        textValue={node.name}
                        title={node.name}
                      >
                        {node.children ? (
                          <Collection items={node.children}>{renderItem}</Collection>
                        ) : null}
                      </FileTree.Item>
                    );
                  }}
                </FileTree>
              ) : null}

              {isAssigning ? (
                <div className="bg-background/60 absolute inset-0 z-10 flex items-center justify-center">
                  <Spinner size="lg" color="accent" />
                </div>
              ) : null}
            </div>
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
