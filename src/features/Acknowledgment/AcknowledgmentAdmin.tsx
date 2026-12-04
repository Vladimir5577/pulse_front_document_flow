'use client';

import { useCallback } from 'react';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  ackAdminDocumentCleared,
  setAckAdminSelectedDocument,
} from '@/redux/acknowledgment/acknowledgmentSlice';

import { AcknowledgmentAdminDocumentDetailPanel } from './AcknowledgmentAdminDocument';
import { AcknowledgmentAdminList } from './AcknowledgmentAdminList';
import { AcknowledgmentSplitView } from './AcknowledgmentSplitView';
import { hasAckOfficeRole } from './constants';
import { useAcknowledgmentSelection } from './useAcknowledgmentSelection';

export default function AcknowledgmentAdmin() {
  const dispatch = useAppDispatch();
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const selectedDocumentId = useAppSelector((state) => state.acknowledgment.adminSelectedDocumentId);
  const canManage = hasAckOfficeRole(userRoles);

  const setSelected = useCallback(
    (id: number | null) => {
      dispatch(setAckAdminSelectedDocument(id));
    },
    [dispatch],
  );

  const onClear = useCallback(() => {
    dispatch(ackAdminDocumentCleared());
  }, [dispatch]);

  const { handleSelectDocument, handleBackToList } = useAcknowledgmentSelection({
    selectedDocumentId,
    setSelected,
    onClear,
  });

  if (!canManage) {
    return <div className="p-4 text-sm text-danger">Реестр доступен только делопроизводству.</div>;
  }

  return (
    <AcknowledgmentSplitView
      selectedDocumentId={selectedDocumentId}
      onSelectDocument={handleSelectDocument}
      onBack={handleBackToList}
      list={AcknowledgmentAdminList}
      detail={(documentId, onBack, detailPanelToggle) => (
        <AcknowledgmentAdminDocumentDetailPanel
          documentId={documentId}
          detailPanelToggle={detailPanelToggle}
          onBack={onBack}
        />
      )}
    />
  );
}
