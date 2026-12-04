'use client';

import { useCallback } from 'react';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  ackDocumentCleared,
  setAckSelectedDocument,
} from '@/redux/acknowledgment/acknowledgmentSlice';

import { AcknowledgmentDocumentDetailPanel } from './AcknowledgmentDocument';
import { AcknowledgmentInboxList } from './AcknowledgmentInboxList';
import { AcknowledgmentSplitView } from './AcknowledgmentSplitView';
import { useAcknowledgmentSelection } from './useAcknowledgmentSelection';

export default function AcknowledgmentInbox() {
  const dispatch = useAppDispatch();
  const selectedDocumentId = useAppSelector((state) => state.acknowledgment.selectedDocumentId);

  const setSelected = useCallback(
    (id: number | null) => {
      dispatch(setAckSelectedDocument(id));
    },
    [dispatch],
  );

  const onClear = useCallback(() => {
    dispatch(ackDocumentCleared());
  }, [dispatch]);

  const { handleSelectDocument, handleBackToList } = useAcknowledgmentSelection({
    selectedDocumentId,
    setSelected,
    onClear,
  });

  return (
    <AcknowledgmentSplitView
      selectedDocumentId={selectedDocumentId}
      onSelectDocument={handleSelectDocument}
      onBack={handleBackToList}
      list={AcknowledgmentInboxList}
      detail={(documentId, onBack, detailPanelToggle) => (
        <AcknowledgmentDocumentDetailPanel
          documentId={documentId}
          detailPanelToggle={detailPanelToggle}
          onBack={onBack}
        />
      )}
    />
  );
}
