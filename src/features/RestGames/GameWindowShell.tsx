'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { findPortalGameByPath } from './gamesRegistry';
import styles from './GameWindowShell.module.css';

interface GameWindowShellProps {
  children: ReactNode;
}

export function GameWindowShell({ children }: GameWindowShellProps) {
  const pathname = usePathname();
  const activeGame = findPortalGameByPath(pathname);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const syncFullscreen = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    syncFullscreen();
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      if (document.fullscreenElement === document.documentElement) {
        void document.exitFullscreen().catch(() => undefined);
      }
    };
  }, []);

  const exitFullscreenIfActive = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    }
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    }
  };

  return (
    <div className={styles.shell}>
      <header className={styles.topBar}>
        <Link href="/rest" className={styles.backLink} onClick={exitFullscreenIfActive}>
          ← В каталог
        </Link>

        <div className={styles.titleCenter}>
          <span className={styles.gameTitle}>{activeGame?.title ?? 'Игровое окно'}</span>
          {activeGame && <span className={styles.genrePill}>{activeGame.genre}</span>}
        </div>

        <button type="button" className={styles.fullscreenBtn} onClick={toggleFullscreen}>
          {isFullscreen ? 'Выйти из полного экрана' : 'Полный экран'}
        </button>
      </header>

      <main
        className={
          activeGame?.fullBleed ? styles.viewportFullBleed : styles.viewportScrollable
        }
      >
        {children}
      </main>
    </div>
  );
}
