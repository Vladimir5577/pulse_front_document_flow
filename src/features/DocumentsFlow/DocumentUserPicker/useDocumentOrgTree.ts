'use client';

import { useEffect, useMemo } from 'react';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { loadDocumentsFlowPickerData } from '@/redux/documentsFlow/documentsFlowThunk';

import { mapOrganizationTreeToItems } from './organizationTree';

export function useDocumentOrgTree(enabled: boolean) {
  const dispatch = useAppDispatch();
  const picker = useAppSelector((state) => state.documentsFlow.picker);

  useEffect(() => {
    if (!enabled) return;
    void dispatch(loadDocumentsFlowPickerData()).catch(() => {});
  }, [dispatch, enabled]);

  const orgTreeItems = useMemo(
    () => mapOrganizationTreeToItems(picker.orgTreeNodes),
    [picker.orgTreeNodes],
  );

  return {
    context: picker.context,
    contextOrgId: picker.context?.organization?.id ?? null,
    isAdmin: picker.context?.isAdmin ?? false,
    loadingOrgTree: enabled && (picker.loading || (!picker.loaded && !picker.error)),
    orgTreeError: picker.error,
    orgTreeItems,
  };
}
