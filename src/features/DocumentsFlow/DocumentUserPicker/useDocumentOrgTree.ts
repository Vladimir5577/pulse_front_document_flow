'use client';

import { useEffect, useState } from 'react';

import { useAppDispatch } from '@/redux/hooks';
import {
  fetchDocumentsFlowContext,
  fetchDocumentsFlowOrganizationTree,
} from '@/redux/documentsFlow/documentsFlowThunk';

import { mapOrganizationTreeToItems, type OrgTreeItem } from './organizationTree';

export function useDocumentOrgTree(enabled: boolean) {
  const dispatch = useAppDispatch();
  const [orgTreeItems, setOrgTreeItems] = useState<OrgTreeItem[]>([]);
  const [contextOrgId, setContextOrgId] = useState<number | null>(null);
  const [loadingOrgTree, setLoadingOrgTree] = useState(false);
  const [orgTreeError, setOrgTreeError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;

    const load = async () => {
      setLoadingOrgTree(true);
      setOrgTreeError(null);

      try {
        const context = await dispatch(fetchDocumentsFlowContext());
        if (cancelled) return;

        setContextOrgId(context.organization?.id ?? null);

        const tree = await dispatch(fetchDocumentsFlowOrganizationTree());
        if (cancelled) return;

        setOrgTreeItems(mapOrganizationTreeToItems(tree.organizations));
      } catch (e: unknown) {
        if (!cancelled) {
          const message =
            e instanceof Error ? e.message : 'Не удалось загрузить дерево организаций';
          setOrgTreeError(message);
          setOrgTreeItems([]);
        }
      } finally {
        if (!cancelled) {
          setLoadingOrgTree(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [dispatch, enabled]);

  return {
    contextOrgId,
    loadingOrgTree,
    orgTreeError,
    orgTreeItems,
  };
}
