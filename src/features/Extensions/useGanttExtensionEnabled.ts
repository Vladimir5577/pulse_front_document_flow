'use client';

import { useEffect, useState } from 'react';

import {
  EXTENSIONS_CHANGED_EVENT,
  GANTT_EXTENSION_STORAGE_KEY,
  readGanttExtensionEnabled,
} from './extensionStorage';

/** Включено ли расширение «Диаграмма Ганта» (localStorage, синхронизация между вкладками). */
export function useGanttExtensionEnabled(): boolean {
  const [enabled, setEnabled] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const sync = () => setEnabled(readGanttExtensionEnabled());
    sync();
    setMounted(true);

    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === GANTT_EXTENSION_STORAGE_KEY) {
        sync();
      }
    };

    window.addEventListener(EXTENSIONS_CHANGED_EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(EXTENSIONS_CHANGED_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return mounted ? enabled : false;
}
