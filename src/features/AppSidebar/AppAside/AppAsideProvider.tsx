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
};

type AppAsideContextValue = {
  target: HTMLElement | null;
  stack: readonly AsideRecord[];
  setTarget: (node: HTMLElement | null) => void;
  register: (id: string, decorative: boolean) => void;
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

  const register = useCallback((id: string, decorative: boolean) => {
    setStack((prev) => {
      const index = prev.findIndex((record) => record.id === id);
      if (index !== -1 && prev[index].decorative === decorative) return prev;
      const next = prev.slice();
      if (index === -1) next.push({ id, decorative });
      else next[index] = { id, decorative };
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
