'use client';

import React, { createContext, useState, useEffect, useCallback } from 'react';
import { useLocalStorage } from '@/hooks/useLocalStorage';

type AccessibilityContextType = {
  isLargeText: boolean;
  toggleLargeText: () => void;
};

const AccessibilityContext = createContext<AccessibilityContextType | undefined>(undefined);

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [isLargeText, setIsLargeText] = useState(false);
  const [getItem, setItem] = useLocalStorage<boolean>('large-text-enabled');

  useEffect(() => {
    const initialValue = getItem() ?? false;
     
    setIsLargeText(initialValue);
    document.documentElement.classList.toggle('large-text', initialValue);
  }, [getItem]);

  const toggleLargeText = useCallback(() => {
    setIsLargeText(prev => {
      const newValue = !prev;
      setItem(newValue);
      document.documentElement.classList.toggle('large-text', newValue);
      return newValue;
    });
  }, [setItem]);

  return <AccessibilityContext.Provider value={{ isLargeText, toggleLargeText }}>{children}</AccessibilityContext.Provider>;
}