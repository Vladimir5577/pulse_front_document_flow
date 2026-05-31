'use client';

import { useEffect, useState } from 'react';
import { useAppSelector } from '@/redux/hooks';
import { fetchKanbanAttachmentBlob, fetchKanbanAttachmentPreviewBlob } from '../utils';

export type KanbanAttachmentBlobVariant = 'preview' | 'full';

function fetchKanbanAttachmentBlobByVariant(
  cardId: number,
  attachmentId: number,
  variant: KanbanAttachmentBlobVariant,
): Promise<Blob> {
  return variant === 'preview'
    ? fetchKanbanAttachmentPreviewBlob(cardId, attachmentId)
    : fetchKanbanAttachmentBlob(cardId, attachmentId, true);
}

export function useKanbanAttachmentBlobUrl(
  cardId: number,
  attachmentId: number,
  enabled = true,
  variant: KanbanAttachmentBlobVariant = 'preview',
): { blobUrl: string | null; failed: boolean; loading: boolean } {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(enabled);

  useEffect(() => {
    if (!enabled) {
      setBlobUrl(null);
      setFailed(false);
      setLoading(false);
      return;
    }

    if (!accessToken) {
      setBlobUrl(null);
      setFailed(true);
      setLoading(false);
      return;
    }

    let objectUrl: string | null = null;
    let cancelled = false;

    setBlobUrl(null);
    setFailed(false);
    setLoading(true);

    void fetchKanbanAttachmentBlobByVariant(cardId, attachmentId, variant)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [accessToken, attachmentId, cardId, enabled, variant]);

  return { blobUrl, failed, loading };
}
