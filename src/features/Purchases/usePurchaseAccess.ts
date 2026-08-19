'use client';

import { useCallback, useEffect } from 'react';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchPurchaseMyAccess } from '@/redux/purchases/purchasesThunk';
import type { PurchaseCapability, PurchaseRoleRef } from '@/types/features/purchases';

const EMPTY_ROLES: PurchaseRoleRef[] = [];

export interface PurchaseAccessState {
  /** Ответ уже пришёл. До этого экраны не решают «прав нет» — иначе мигнёт отказом. */
  isLoaded: boolean;
  /** Полномочие есть. Список считает бэкенд, включая обход для ROLE_ADMIN. */
  can: (capability: PurchaseCapability) => boolean;
  /** Справочник ролей и состав участников — только админ. */
  isAdmin: boolean;
  /** Мои функции в модуле: показываем на экранах, чтобы было видно, откуда права. */
  roles: PurchaseRoleRef[];
}

/**
 * Мои полномочия в модуле закупок.
 *
 * Заменяет прежние проверки `userRoles.includes('ROLE_PURCHASE_…')`: роли модуля
 * живут в своей таблице, в JWT их нет, и единственный, кто знает права, — бэк.
 *
 * Запрос идёт один на сессию стора: сам thunk отбрасывает повторные вызовы, так
 * что хук можно звать на каждом экране модуля.
 */
export function usePurchaseAccess(): PurchaseAccessState {
  const dispatch = useAppDispatch();
  const access = useAppSelector((state) => state.purchases.access);
  const isLoaded = useAppSelector((state) => state.purchases.accessLoaded);

  useEffect(() => {
    void dispatch(fetchPurchaseMyAccess());
  }, [dispatch]);

  const can = useCallback(
    (capability: PurchaseCapability) => access?.capabilities.includes(capability) ?? false,
    [access],
  );

  return {
    isLoaded,
    can,
    isAdmin: access?.isAdmin ?? false,
    roles: access?.roles ?? EMPTY_ROLES,
  };
}
