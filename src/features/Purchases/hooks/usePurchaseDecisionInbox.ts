'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  purchaseDecisionQueueActiveChanged,
  purchaseDecisionRemoved,
} from '@/redux/purchases/purchasesSlice';
import { fetchPurchaseDecisionRequired } from '@/redux/purchases/purchasesThunk';
import type { PurchaseDetail } from '@/types/features/purchases';

export function usePurchaseDecisionInbox(options?: {
  onDecided?: (purchaseId: number) => void;
  enabled?: boolean;
  initialDecisionId?: number | null;
}) {
  const dispatch = useAppDispatch();
  const onDecided = options?.onDecided;
  const enabled = options?.enabled !== false;
  const [initialDecisionId] = useState(options?.initialDecisionId);
  const serverQueue = useAppSelector((state) => state.purchases.decisionQueue);
  const queueLoading = useAppSelector((state) => state.purchases.decisionQueueLoading);
  const queueLoaded = useAppSelector((state) => state.purchases.decisionQueueLoaded);
  const queueError = useAppSelector((state) => state.purchases.decisionQueueError);

  const userId = useAppSelector((state) => state.auth.user?.id);
  const [selection, setSelection] = useState<{
    userId: number;
    focusId: number | null;
    fallback?: PurchaseDetail;
  } | null>(null);
  if (selection && selection.userId !== userId) setSelection(null);
  const fallback = selection?.fallback;
  if (selection && selection.userId === userId && fallback && !queueLoading && serverQueue.some((item) => item.id === fallback.id)) {
    setSelection({ ...selection, fallback: undefined });
  }
  const detail = useAppSelector((state) =>
    fallback && state.purchases.detail?.id === fallback.id ? state.purchases.detail : null,
  );
  const queue = useMemo(() => {
    if (!fallback || serverQueue.some((item) => item.id === fallback.id)) return serverQueue;
    return [detail ?? fallback, ...serverQueue];
  }, [serverQueue, detail, fallback]);

  useEffect(() => {
    if (!enabled) return;
    dispatch(purchaseDecisionQueueActiveChanged(true));
    if (initialDecisionId == null) {
      void dispatch(fetchPurchaseDecisionRequired()).catch(() => {});
    }
    return () => {
      dispatch(purchaseDecisionQueueActiveChanged(false));
    };
  }, [dispatch, enabled, initialDecisionId]);

  const open = useCallback((purchaseId?: number, card?: PurchaseDetail) => {
    if (userId == null) return;
    setSelection({
      userId,
      focusId: purchaseId ?? null,
      fallback: card?.id === purchaseId ? card : undefined,
    });
    void dispatch(fetchPurchaseDecisionRequired({ foreground: true })).catch(() => {});
  }, [dispatch, userId]);

  const setOpen = useCallback((value: boolean) => {
    if (!value) setSelection(null);
  }, []);

  const handleDecided = useCallback(
    (purchaseId: number) => {
      setSelection((previous) => previous?.fallback?.id === purchaseId
        ? { ...previous, fallback: undefined }
        : previous);
      dispatch(purchaseDecisionRemoved(purchaseId));
      onDecided?.(purchaseId);
      void dispatch(fetchPurchaseDecisionRequired({ silent: true, foreground: true }));
    },
    [dispatch, onDecided],
  );

  return {
    queue,
    queueLoading,
    queueLoaded,
    queueError,
    isOpen: selection !== null,
    setOpen,
    focusId: selection?.focusId ?? null,
    open,
    handleDecided,
  };
}

/** `?decision=1` после рецензии: открыть «Нужно решение» на этой заявке. Флаг в адресе остаётся. */
export function useOpenDecisionFromUrl(open: (purchaseId?: number) => void, purchaseId: number | null) {
  const searchParams = useSearchParams();
  const opened = useRef(false);

  useEffect(() => {
    if (purchaseId == null || searchParams.get('decision') !== '1' || opened.current) {
      return;
    }
    opened.current = true;
    open(purchaseId);
  }, [open, purchaseId, searchParams]);
}
