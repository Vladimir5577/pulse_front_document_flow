'use client';

import { useEffect, useRef, useState } from 'react';
import { fetchProfileAvatarPreview, normalizeAvatarUrl } from '@/features/Settings/profileApi';

function needsAuthenticatedFetch(url: string): boolean {
  const normalized = normalizeAvatarUrl(url) ?? url;
  return normalized.startsWith('/spa/api/');
}

export function useAvatarPreview(
  sourceAvatarUrl: string | null | undefined,
  accessToken: string | null | undefined,
): string | null {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const loadSeqRef = useRef(0);

  useEffect(() => {
    loadSeqRef.current += 1;
    const loadSeq = loadSeqRef.current;

    const revokeObjectUrl = () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };

    revokeObjectUrl();

    if (!sourceAvatarUrl) {
      setPreviewUrl(null);
      return revokeObjectUrl;
    }

    const normalizedUrl = normalizeAvatarUrl(sourceAvatarUrl) ?? sourceAvatarUrl;

    if (!needsAuthenticatedFetch(sourceAvatarUrl)) {
      setPreviewUrl(normalizedUrl);
      return revokeObjectUrl;
    }

    if (!accessToken) {
      setPreviewUrl(null);
      return revokeObjectUrl;
    }

    let cancelled = false;

    void (async () => {
      try {
        const objectUrl = await fetchProfileAvatarPreview(accessToken, sourceAvatarUrl);
        if (cancelled || loadSeq !== loadSeqRef.current) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        objectUrlRef.current = objectUrl;
        setPreviewUrl(objectUrl);
      } catch {
        if (!cancelled && loadSeq === loadSeqRef.current) {
          setPreviewUrl(null);
        }
      }
    })();

    return () => {
      cancelled = true;
      revokeObjectUrl();
    };
  }, [accessToken, sourceAvatarUrl]);

  return previewUrl;
}
