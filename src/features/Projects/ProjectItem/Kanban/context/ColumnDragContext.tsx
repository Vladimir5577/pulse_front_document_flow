'use client';

import { createContext, useContext } from 'react';

const ColumnDragContext = createContext(false);

export const ColumnDragProvider = ColumnDragContext.Provider;

export function useIsColumnDragging(): boolean {
  return useContext(ColumnDragContext);
}
