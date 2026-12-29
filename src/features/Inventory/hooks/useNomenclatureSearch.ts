import { useEffect } from 'react';

import { useAppDispatch } from '@/redux/hooks';
import { searchInventoryNomenclature } from '@/redux/inventory/inventoryThunk';

const SEARCH_DEBOUNCE_MS = 300;

export function useNomenclatureSearch(isOpen: boolean, search: string) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!isOpen) return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void dispatch(searchInventoryNomenclature(search, controller.signal));
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [dispatch, isOpen, search]);
}
