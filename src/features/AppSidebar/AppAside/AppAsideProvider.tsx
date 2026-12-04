'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

type AsideRecord = {
  id: string;
  decorative: boolean;
  widthKey: string;
  defaultSize: number;
};

type AppAsideContextValue = {
  target: HTMLElement | null;
  stack: readonly AsideRecord[];
  setTarget: (node: HTMLElement | null) => void;
  register: (id: string, decorative: boolean, widthKey: string, defaultSize: number) => void;
  unregister: (id: string) => void;
};

const AppAsideContext = createContext<AppAsideContextValue | null>(null);

export function useAppAsideContext() {
  const context = useContext(AppAsideContext);
  if (!context) {
    throw new Error('AppAside must be used inside AppAsideProvider');
  }
  return context;
}

export function AppAsideProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [stack, setStack] = useState<AsideRecord[]>([]);

  const register = useCallback((
    id: string,
    decorative: boolean,
    widthKey: string,
    defaultSize: number,
  ) => {
    setStack((prev) => {
      const index = prev.findIndex((record) => record.id === id);
      const nextRecord = { id, decorative, widthKey, defaultSize };
      if (index === -1) return [...prev, nextRecord];
      const current = prev[index];
      if (
        current.decorative === decorative
        && current.widthKey === widthKey
        && current.defaultSize === defaultSize
      ) return prev;
      const next = prev.slice();
      next[index] = nextRecord;
      return next;
    });
  }, []);

  const unregister = useCallback((id: string) => {
    setStack((prev) => (
      prev.some((record) => record.id === id) ? prev.filter((record) => record.id !== id) : prev
    ));
  }, []);

  const value = useMemo(
    () => ({ target, stack, setTarget, register, unregister }),
    [target, stack, register, unregister],
  );

  return <AppAsideContext.Provider value={value}>{children}</AppAsideContext.Provider>;
}
