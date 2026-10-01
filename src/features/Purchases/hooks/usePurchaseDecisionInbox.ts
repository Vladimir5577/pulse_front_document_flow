'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  purchaseDecisionQueueFetched,
  purchaseDecisionRemoved,
} from '@/redux/purchases/purchasesSlice';
import { fetchPurchaseDecisionRequired } from '@/redux/purchases/purchasesThunk';
import type { PurchaseDetail } from '@/types/features/purchases';

export function usePurchaseDecisionInbox(options?: {
  onDecided?: (purchaseId: number) => void;
  /** false — не грузить: родитель ещё выбирает вид и inbox живёт в другом дереве. */
  enabled?: boolean;
}) {
  const dispatch = useAppDispatch();
  const onDecided = options?.onDecided;
  const enabled = options?.enabled !== false;
  const queue = useAppSelector((state) => state.purchases.decisionQueue);
  const queueLoading = useAppSelector((state) => state.purchases.decisionQueueLoading);
  const queueLoaded = useAppSelector((state) => state.purchases.decisionQueueLoaded);

  const [isOpen, setOpen] = useState(false);
  const [focusId, setFocusId] = useState<number | null>(null);
  const ticket = useRef(0);

  const load = useCallback(() => {
    if (!enabled) {
      return;
    }
    void dispatch(fetchPurchaseDecisionRequired()).catch(() => {
      // apiFetch показывает toast
    });
  }, [dispatch, enabled]);

  useEffect(load, [load]);

  const open = useCallback((purchaseId?: number, fallback?: PurchaseDetail) => {
    const id = ++ticket.current;
    setFocusId(purchaseId ?? null);
    setOpen(true);
    void dispatch(fetchPurchaseDecisionRequired({ foreground: true }))
      .then((items) => {
        if (ticket.current !== id) {
          return;
        }
        if (
          purchaseId != null
          && !items.some((item) => item.id === purchaseId)
          && fallback?.id === purchaseId
        ) {
          dispatch(purchaseDecisionQueueFetched([fallback, ...items]));
        }
      })
      .catch(() => {
        if (ticket.current === id && fallback && fallback.id === purchaseId) {
          dispatch(purchaseDecisionQueueFetched([fallback]));
        }
      });
  }, [dispatch]);

  const handleDecided = useCallback(
    (purchaseId: number) => {
      dispatch(purchaseDecisionRemoved(purchaseId));
      onDecided?.(purchaseId);
      void dispatch(fetchPurchaseDecisionRequired({ silent: true }));
    },
    [dispatch, onDecided],
  );

  return {
    queue,
    queueLoading,
    queueLoaded,
    isOpen,
    setOpen,
    focusId,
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
