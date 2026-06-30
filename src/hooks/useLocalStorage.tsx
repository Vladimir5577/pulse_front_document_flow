import { useCallback } from 'react';

export type TUseLocalStorage<T> = [
    () => T | undefined,
    (value: T) => void,
    () => void,
];

export function useLocalStorage<T>(key: string): TUseLocalStorage<T> {
  const setItem = useCallback((value: T): void => {
    if (typeof window === 'undefined') return undefined;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.log(error);
    }
  }, [key]);

  const getItem = useCallback((): T | undefined => {
    if (typeof window === 'undefined') return undefined;
    try {
      const item = window.localStorage.getItem(key);

      if (item === null) return undefined;

      return JSON.parse(item);
    } catch (error) {
      console.log(error);

      return undefined;
    }
  }, [key]);

  const removeItem = useCallback((): void => {
    if (typeof window === 'undefined') return undefined;
    try {
      window.localStorage.removeItem(key);
    } catch (error) {
      console.log(error);
    }
  }, [key]);

  return [getItem, setItem, removeItem];
}
