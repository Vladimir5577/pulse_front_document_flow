'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchPurchaseDecisionCount } from '@/redux/purchases/purchasesThunk';

/**
 * Кнопка и модалка «Нужно решение». Саму очередь модалка листает страницами,
 * здесь — только счётчик из стора (его грузит меню) и открытие на нужной заявке.
 */
export function usePurchaseDecisionInbox(options?: {
  onDecided?: (purchaseId: number) => void;
}) {
  const dispatch = useAppDispatch();
  const onDecided = options?.onDecided;
  const count = useAppSelector((state) => state.purchases.decisionCount);
  const countLoaded = useAppSelector((state) => state.purchases.decisionCountLoaded);

  const [isOpen, setOpen] = useState(false);
  const [focusId, setFocusId] = useState<number | null>(null);

  const open = useCallback((purchaseId?: number) => {
    setFocusId(purchaseId ?? null);
    setOpen(true);
  }, []);

  const handleDecided = useCallback(
    (purchaseId: number) => {
      onDecided?.(purchaseId);
      void dispatch(fetchPurchaseDecisionCount());
    },
    [dispatch, onDecided],
  );

  return {
    count,
    countLoaded,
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
