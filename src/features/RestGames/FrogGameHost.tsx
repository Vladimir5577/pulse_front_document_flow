'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { requestLeaderboard } from '@/redux/restGames/restGamesSlice';
import { FROG_STORAGE_PREFIX, getFrogSaveStorageKey } from './restProgress';

type FrogSavedState = {
  highestLevel: number;
  bestScore: number;
};

const frogThemeTokens = [
  'foreground', 'muted', 'border', 'focus', 'backdrop', 'surface', 'surface-secondary',
  'surface-tertiary', 'surface-shadow', 'overlay', 'overlay-foreground', 'overlay-shadow',
  'accent', 'accent-hover', 'accent-foreground', 'warning', 'warning-foreground',
  'success-soft-foreground', 'radius', 'field-radius', 'text-xs', 'text-sm', 'text-base',
  'text-xl', 'text-2xl', 'font-weight-medium', 'font-weight-semibold', 'font-weight-bold',
  'font-weight-extrabold',
];

function applyFrogTheme(frame: HTMLIFrameElement) {
  const root = frame.contentDocument?.documentElement;
  if (!root) return;
  const theme = getComputedStyle(frame);
  for (const token of frogThemeTokens) {
    root.style.setProperty(`--${token}`, theme.getPropertyValue(`--${token}`));
  }
}

function readFrogSavedState(accountId?: number | string | null): FrogSavedState {
  if (typeof window === 'undefined') {
    return { highestLevel: 1, bestScore: 0 };
  }
  const primaryKey = getFrogSaveStorageKey(accountId);
  const guestKey = `${FROG_STORAGE_PREFIX}:guest`;
  const parseEntry = (storageKey: string): FrogSavedState | null => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) {
        return null;
      }
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return null;
      }
      const record = parsed as Record<string, unknown>;
      const highestLevel =
        typeof record.highestLevel === 'number' && Number.isFinite(record.highestLevel)
          ? Math.max(1, Math.floor(record.highestLevel))
          : 1;
      const bestScore =
        typeof record.bestScore === 'number' && Number.isFinite(record.bestScore)
          ? Math.max(0, Math.floor(record.bestScore))
          : 0;
      return { highestLevel, bestScore };
    } catch {
      return null;
    }
  };

  const primaryState = parseEntry(primaryKey);
  const guestState = primaryKey !== guestKey ? parseEntry(guestKey) : null;

  return {
    highestLevel: Math.max(1, primaryState?.highestLevel ?? 1, guestState?.highestLevel ?? 1),
    bestScore: Math.max(0, primaryState?.bestScore ?? 0, guestState?.bestScore ?? 0),
  };
}

function writeFrogSavedState(
  accountId: number | string | null | undefined,
  patch: Partial<FrogSavedState>,
): FrogSavedState {
  const current = readFrogSavedState(accountId);
  const nextState: FrogSavedState = {
    highestLevel: Math.max(
      current.highestLevel,
      typeof patch.highestLevel === 'number' && Number.isFinite(patch.highestLevel)
        ? Math.max(1, Math.floor(patch.highestLevel))
        : 1,
    ),
    bestScore: Math.max(
      current.bestScore,
      typeof patch.bestScore === 'number' && Number.isFinite(patch.bestScore)
        ? Math.max(0, Math.floor(patch.bestScore))
        : 0,
    ),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(getFrogSaveStorageKey(accountId), JSON.stringify(nextState));
    } catch {
      return nextState;
    }
  }
  return nextState;
}

export function FrogGameHost() {
  const dispatch = useAppDispatch();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const isAuthenticated = useAppSelector((state) => Boolean(state.auth.accessToken));
  const accountId = useAppSelector((state) => state.auth.user?.id ?? null);
  const zumaBoard = useAppSelector((state) => state.restGames.leaders.zuma);

  useEffect(() => {
    const frame = iframeRef.current;
    if (!frame) return;
    const syncTheme = () => applyFrogTheme(frame);
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme', 'style'],
    });
    document.head.addEventListener('load', syncTheme, true);
    return () => {
      observer.disconnect();
      document.head.removeEventListener('load', syncTheme, true);
    };
  }, []);

  const postToFrogFrame = useCallback((payload: Record<string, unknown>) => {
    const targetWindow = iframeRef.current?.contentWindow;
    if (!targetWindow || typeof window === 'undefined') {
      return;
    }
    targetWindow.postMessage(payload, window.location.origin);
  }, []);

  const syncPortalSnapshotToFrame = useCallback(() => {
    const savedProgress = readFrogSavedState(accountId);
    postToFrogFrame({
      type: 'frog:portal-sync',
      isAuthenticated,
      items: zumaBoard.items,
      personal: zumaBoard.personal ?? null,
      newRecord: Boolean(zumaBoard.newRecord),
      status: zumaBoard.status,
      savedProgress,
    });
  }, [accountId, isAuthenticated, postToFrogFrame, zumaBoard]);

  useEffect(() => {
    if (isAuthenticated) {
      void dispatch(requestLeaderboard({ game: 'zuma' }));
    }
  }, [dispatch, isAuthenticated]);

  useEffect(() => {
    syncPortalSnapshotToFrame();
  }, [syncPortalSnapshotToFrame]);

  useEffect(() => {
    const onFrameMessage = (event: MessageEvent) => {
      if (
        typeof window === 'undefined' ||
        event.origin !== window.location.origin ||
        event.source !== iframeRef.current?.contentWindow ||
        !event.data ||
        typeof event.data !== 'object'
      ) {
        return;
      }

      const message = event.data as Record<string, unknown>;
      const messageType = message.type;

      if (messageType === 'frog:ready') {
        if (isAuthenticated) {
          void dispatch(requestLeaderboard({ game: 'zuma' }));
        }
        syncPortalSnapshotToFrame();
        return;
      }

      if (messageType === 'frog:progress') {
        const level = typeof message.highestLevel === 'number' ? message.highestLevel : 1;
        const score = typeof message.bestScore === 'number' ? message.bestScore : 0;
        const updatedProgress = writeFrogSavedState(accountId, {
          highestLevel: level,
          bestScore: score,
        });
        postToFrogFrame({
          type: 'frog:progress-saved',
          savedProgress: updatedProgress,
        });
        return;
      }

      if (messageType === 'frog:submit-score') {
        const rawScore = typeof message.score === 'number' && Number.isFinite(message.score)
          ? Math.max(0, Math.floor(message.score))
          : 0;
        const rawLevel = typeof message.highestLevel === 'number' && Number.isFinite(message.highestLevel)
          ? Math.max(1, Math.floor(message.highestLevel))
          : 1;
        const previousLocalBest = readFrogSavedState(accountId).bestScore;
        const updatedProgress = writeFrogSavedState(accountId, {
          highestLevel: rawLevel,
          bestScore: rawScore,
        });
        const isLocalNewRecord = rawScore > 0 && rawScore > previousLocalBest;

        if (!isAuthenticated || rawScore <= 0) {
          postToFrogFrame({
            type: 'frog:score-submitted',
            isAuthenticated,
            items: zumaBoard.items,
            personal: zumaBoard.personal ?? updatedProgress.bestScore,
            newRecord: isLocalNewRecord,
            savedProgress: updatedProgress,
          });
          return;
        }

        void dispatch(requestLeaderboard({ game: 'zuma', score: rawScore }))
          .unwrap()
          .then((response) => {
            postToFrogFrame({
              type: 'frog:score-submitted',
              isAuthenticated: true,
              items: response.items,
              personal: response.personal ?? updatedProgress.bestScore,
              newRecord: Boolean(response.newRecord) || isLocalNewRecord,
              savedProgress: updatedProgress,
            });
          })
          .catch(() => {
            postToFrogFrame({
              type: 'frog:score-submitted',
              isAuthenticated: true,
              error: true,
              items: zumaBoard.items,
              personal: zumaBoard.personal ?? updatedProgress.bestScore,
              newRecord: isLocalNewRecord,
              savedProgress: updatedProgress,
            });
          });
      }
    };

    window.addEventListener('message', onFrameMessage);
    return () => {
      window.removeEventListener('message', onFrameMessage);
    };
  }, [accountId, dispatch, isAuthenticated, postToFrogFrame, syncPortalSnapshotToFrame, zumaBoard]);

  return (
    <iframe
      ref={iframeRef}
      src="/rest/index.html"
      onLoad={(event) => applyFrogTheme(event.currentTarget)}
      title="Лягуш"
      allow="fullscreen"
      className="block h-full w-full border-0"
    />
  );
}
