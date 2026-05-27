'use client';

import { createContext, useContext } from 'react';

export type KanbanDnDActiveKind = 'column' | 'card' | null;

const KanbanDnDContext = createContext<KanbanDnDActiveKind>(null);

export const KanbanDnDActiveProvider = KanbanDnDContext.Provider;

export function useKanbanDnDActive(): KanbanDnDActiveKind {
  return useContext(KanbanDnDContext);
}
