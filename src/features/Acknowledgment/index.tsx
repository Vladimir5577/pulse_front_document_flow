'use client';

import { useCallback } from 'react';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  ackDocumentCleared,
  setAckSelectedDocument,
} from '@/redux/acknowledgment/acknowledgmentSlice';

import {
  ACK_INBOX_DETAIL_PANEL_ID,
  ACK_INBOX_LIST_PANEL_ID,
  ACK_INBOX_RESIZABLE_AUTO_SAVE_ID,
} from './acknowledgmentLayout';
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
      autoSaveId={ACK_INBOX_RESIZABLE_AUTO_SAVE_ID}
      listPanelId={ACK_INBOX_LIST_PANEL_ID}
      detailPanelId={ACK_INBOX_DETAIL_PANEL_ID}
      selectedDocumentId={selectedDocumentId}
      onSelectDocument={handleSelectDocument}
      onBack={handleBackToList}
      list={(props) => <AcknowledgmentInboxList {...props} />}
      detail={(documentId, onBack) => (
        <AcknowledgmentDocumentDetailPanel documentId={documentId} onBack={onBack} />
      )}
    />
  );
}
