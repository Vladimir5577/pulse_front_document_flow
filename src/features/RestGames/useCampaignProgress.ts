'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppDispatch } from '@/redux/hooks';
import { requestCampaignProgress } from '@/redux/restGames/restGamesSlice';
import { CAMPAIGN_LEVELS } from './blockBlastCampaign';
import { BLOCK_BLAST_STORAGE_PREFIX } from './restProgress';

const GUEST_CAMPAIGN_KEY = `${BLOCK_BLAST_STORAGE_PREFIX}:guest`;

function readStoredCampaignLevel(storageKey?: string): number {
  if (!storageKey || typeof window === 'undefined') {
    return 0;
  }
  try {
    const directValue = Number(window.localStorage.getItem(storageKey));
    const parsedDirect = Number.isInteger(directValue)
      ? Math.max(0, Math.min(CAMPAIGN_LEVELS, directValue))
      : 0;
    if (parsedDirect > 0 || storageKey === GUEST_CAMPAIGN_KEY || !storageKey.startsWith(`${BLOCK_BLAST_STORAGE_PREFIX}:`)) {
      return parsedDirect;
    }
    const guestValue = Number(window.localStorage.getItem(GUEST_CAMPAIGN_KEY));
    const parsedGuest = Number.isInteger(guestValue)
      ? Math.max(0, Math.min(CAMPAIGN_LEVELS, guestValue))
      : 0;
    if (parsedGuest > 0) {
      window.localStorage.setItem(storageKey, String(parsedGuest));
    }
    return parsedGuest;
  } catch {
    return 0;
  }
}

export function useCampaignProgress(
  storageKey?: string,
  accountId?: number,
  isVisible = false,
) {
  const dispatch = useAppDispatch();
  const [completed, setCompleted] = useState(() => readStoredCampaignLevel(storageKey));
  const [status, setStatus] = useState<'loading' | 'ready' | 'saving' | 'error'>('ready');
  const highestCompletedRef = useRef(completed);
  const confirmedServerLevelRef = useRef(0);
  const activeRequestIdRef = useRef<string | null>(null);

  useEffect(() => {
    const storedForAccount = readStoredCampaignLevel(storageKey);
    if (storedForAccount !== highestCompletedRef.current) {
      highestCompletedRef.current = storedForAccount;
      confirmedServerLevelRef.current = 0;
      setCompleted(storedForAccount);
    }
  }, [storageKey]);

  const rememberLevel = useCallback((candidateLevel: number) => {
    const cachedLevel = readStoredCampaignLevel(storageKey);
    const nextHighest = Math.max(candidateLevel, cachedLevel, highestCompletedRef.current);
    if (nextHighest > highestCompletedRef.current) {
      highestCompletedRef.current = nextHighest;
      setCompleted(nextHighest);
    }
    if (storageKey && nextHighest > cachedLevel) {
      try {
        window.localStorage.setItem(storageKey, String(nextHighest));
      } catch {
        return nextHighest;
      }
    }
    return nextHighest;
  }, [storageKey]);

  const sync = useCallback(async (completedLevel?: number) => {
    const localHighest = rememberLevel(completedLevel ?? 0);
    if (accountId === undefined || (activeRequestIdRef.current !== null && completedLevel === undefined)) {
      return;
    }

    const shouldUploadLocalProgress = localHighest > confirmedServerLevelRef.current;
    if (shouldUploadLocalProgress) {
      setStatus('saving');
    }

    const request = dispatch(
      requestCampaignProgress({
        accountId,
        completed: shouldUploadLocalProgress ? localHighest : undefined,
      }),
    );
    activeRequestIdRef.current = request.requestId;
    const abortTimer = window.setTimeout(() => request.abort(), 10_000);
    try {
      const responsePayload = await request.unwrap();
      if (activeRequestIdRef.current !== request.requestId) {
        return;
      }
      confirmedServerLevelRef.current = responsePayload.completed;
      rememberLevel(responsePayload.completed);
      setStatus('ready');
    } catch {
      if (activeRequestIdRef.current === request.requestId) {
        setStatus('error');
      }
    } finally {
      window.clearTimeout(abortTimer);
      if (activeRequestIdRef.current === request.requestId) {
        activeRequestIdRef.current = null;
      }
    }
  }, [accountId, dispatch, rememberLevel]);

  useEffect(() => {
    if (!isVisible || accountId === undefined) {
      return;
    }
    const refreshOnResume = () => {
      if (!document.hidden) {
        void sync();
      }
    };
    refreshOnResume();
    window.addEventListener('focus', refreshOnResume);
    window.addEventListener('online', refreshOnResume);
    document.addEventListener('visibilitychange', refreshOnResume);
    return () => {
      window.removeEventListener('focus', refreshOnResume);
      window.removeEventListener('online', refreshOnResume);
      document.removeEventListener('visibilitychange', refreshOnResume);
    };
  }, [accountId, isVisible, sync]);

  useEffect(() => () => {
    activeRequestIdRef.current = null;
  }, []);

  return { completed, status, sync };
}
