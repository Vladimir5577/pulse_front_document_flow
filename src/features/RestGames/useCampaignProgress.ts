'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppDispatch } from '@/redux/hooks';
import { requestCampaignProgress } from '@/redux/restGames/restGamesSlice';
import { CAMPAIGN_LEVELS } from './blockBlastCampaign';

function readProgress(key?: string) {
  if (!key || typeof window === 'undefined') return 0;
  try {
    const value = Number(localStorage.getItem(key));
    return Number.isInteger(value) ? Math.max(0, Math.min(CAMPAIGN_LEVELS, value)) : 0;
  } catch {
    return 0;
  }
}

export function useCampaignProgress(storageKey?: string, accountId?: number, visible = false) {
  const dispatch = useAppDispatch();
  const [completed, setCompleted] = useState(() => readProgress(storageKey));
  const [status, setStatus] = useState<'loading' | 'ready' | 'saving' | 'error'>(accountId === undefined ? 'ready' : 'loading');
  const best = useRef(completed);
  const confirmed = useRef(0);
  const pending = useRef<string | null>(null);

  const remember = useCallback((level: number) => {
    const cached = readProgress(storageKey);
    const next = Math.max(level, cached, best.current);
    if (next > best.current) {
      best.current = next;
      setCompleted(next);
    }
    if (storageKey && next > cached) {
      try { localStorage.setItem(storageKey, String(next)); } catch { /* Retain progress in this session. */ }
    }
    return next;
  }, [storageKey]);

  const sync = useCallback(async (level?: number) => {
    const local = remember(level ?? 0);
    if (accountId === undefined || (pending.current !== null && level === undefined)) return;

    if (level !== undefined && local > confirmed.current) setStatus('saving');
    const request = dispatch(requestCampaignProgress({ accountId, completed: local > confirmed.current ? local : undefined }));
    pending.current = request.requestId;
    const timeout = window.setTimeout(() => request.abort(), 10_000);
    try {
      const result = await request.unwrap();
      if (pending.current !== request.requestId) return;
      confirmed.current = result.completed;
      remember(result.completed);
      setStatus('ready');
    } catch {
      if (pending.current === request.requestId) setStatus('error');
    } finally {
      window.clearTimeout(timeout);
      if (pending.current === request.requestId) pending.current = null;
    }
  }, [accountId, dispatch, remember]);

  useEffect(() => {
    if (!visible || accountId === undefined) return;
    const refresh = () => { if (!document.hidden) void sync(); };
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [accountId, sync, visible]);

  useEffect(() => () => { pending.current = null; }, []);

  return { completed, status, sync };
}
