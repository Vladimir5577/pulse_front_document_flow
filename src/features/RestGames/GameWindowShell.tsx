'use client';

import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ReactReduxContext } from 'react-redux';
import {
  ArrowLeft,
  ArrowsRotateLeft,
  ArrowUpRightFromSquare,
  Check,
  ChevronDown,
  ChevronsCollapseUpRight,
  ChevronsExpandUpRight,
  LayoutCellsLarge,
} from '@gravity-ui/icons';
import type { RootState } from '@/redux/store';
import { GameErrorBoundary } from './GameErrorBoundary';
import { PORTAL_GAMES, findPortalGameByPath } from './gamesRegistry';
import { openGameInDedicatedWindow, recordRecentGame } from './restProgress';
import styles from './GameWindowShell.module.css';

interface GameWindowShellProps {
  children: ReactNode;
}

function useOptionalAccountId(): number | undefined {
  const reduxContext = useContext(ReactReduxContext);

  const subscribeToStore = useCallback(
    (onStoreChange: () => void) => {
      if (!reduxContext) {
        return () => undefined;
      }
      return reduxContext.store.subscribe(onStoreChange);
    },
    [reduxContext],
  );

  const readAccountIdSnapshot = useCallback(() => {
    const storeState = reduxContext?.store.getState() as RootState | undefined;
    return storeState?.auth.user?.id;
  }, [reduxContext]);

  return useSyncExternalStore(
    subscribeToStore,
    readAccountIdSnapshot,
    () => undefined,
  );
}

export function GameWindowShell({ children }: GameWindowShellProps) {
  const pathname = usePathname();
  const activeGame = findPortalGameByPath(pathname);
  const activeGameId = activeGame?.id;
  const accountId = useOptionalAccountId();

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [canUseFullscreen, setCanUseFullscreen] = useState(false);
  const [isStandalonePopup, setIsStandalonePopup] = useState(false);
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const [instanceKey, setInstanceKey] = useState(0);

  const switcherContainerRef = useRef<HTMLDivElement | null>(null);
  const switcherTriggerRef = useRef<HTMLButtonElement | null>(null);
  const switcherMenuRef = useRef<HTMLDivElement | null>(null);
  const switcherMenuId = useId();

  const isFullBleed = activeGame?.fullBleed ?? false;

  useEffect(() => {
    setIsStandalonePopup(
      Boolean(window.opener) || window.name.startsWith('pulse-game-'),
    );
    setCanUseFullscreen(
      Boolean(
        document.fullscreenEnabled &&
        typeof document.documentElement.requestFullscreen === 'function',
      ),
    );
  }, []);

  useEffect(() => {
    if (!activeGameId) {
      return;
    }
    recordRecentGame(activeGameId, accountId);
  }, [activeGameId, accountId]);

  useEffect(() => {
    setIsSwitcherOpen(false);
  }, [pathname]);

  useEffect(() => {
    const syncFullscreenState = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    syncFullscreenState();
    document.addEventListener('fullscreenchange', syncFullscreenState);

    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreenState);
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => undefined);
      }
    };
  }, []);

  useEffect(() => {
    if (!isSwitcherOpen) {
      return;
    }

    const closeOnOutsideClick = (event: MouseEvent) => {
      const container = switcherContainerRef.current;
      if (container && event.target instanceof Node && !container.contains(event.target)) {
        setIsSwitcherOpen(false);
      }
    };

    const closeOnEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsSwitcherOpen(false);
        switcherTriggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscapeKey);

    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscapeKey);
    };
  }, [isSwitcherOpen]);

  useEffect(() => {
    if (!isSwitcherOpen) {
      return;
    }
    const menuElement = switcherMenuRef.current;
    if (!menuElement) {
      return;
    }
    const activeOption = menuElement.querySelector<HTMLAnchorElement>('[data-active-game="true"]');
    const firstOption = menuElement.querySelector<HTMLAnchorElement>('[role="menuitem"]');
    (activeOption ?? firstOption)?.focus();
  }, [isSwitcherOpen]);

  const exitFullscreenIfActive = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    }
  }, []);

  const toggleFullscreenMode = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else if (document.documentElement.requestFullscreen) {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    }
  }, []);

  const reloadActiveGame = useCallback(() => {
    setIsSwitcherOpen(false);
    setInstanceKey((currentKey) => currentKey + 1);
  }, []);

  const openActiveGameInPopup = useCallback(() => {
    if (!activeGame) {
      return;
    }
    openGameInDedicatedWindow(activeGame.href, activeGame.id);
  }, [activeGame]);

  const toggleSwitcherMenu = useCallback(() => {
    setIsSwitcherOpen((wasOpen) => !wasOpen);
  }, []);

  const closeSwitcherMenu = useCallback(() => {
    setIsSwitcherOpen(false);
  }, []);

  const navigateSwitcherByKeyboard = useCallback((event: ReactKeyboardEvent<HTMLDivElement>) => {
    const menuElement = switcherMenuRef.current;
    if (!menuElement) {
      return;
    }

    if (event.key === 'Tab') {
      setIsSwitcherOpen(false);
      return;
    }

    const optionLinks = Array.from(
      menuElement.querySelectorAll<HTMLAnchorElement>('[role="menuitem"]'),
    );
    if (optionLinks.length === 0) {
      return;
    }

    const currentIndex = optionLinks.indexOf(document.activeElement as HTMLAnchorElement);

    if (event.key === ' ' && currentIndex >= 0) {
      event.preventDefault();
      optionLinks[currentIndex]?.click();
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const nextIndex = currentIndex >= 0 ? (currentIndex + 1) % optionLinks.length : 0;
      optionLinks[nextIndex]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const previousIndex =
        currentIndex > 0 ? currentIndex - 1 : optionLinks.length - 1;
      optionLinks[previousIndex]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      optionLinks[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      optionLinks[optionLinks.length - 1]?.focus();
    }
  }, []);

  const shellThemeClass = isFullBleed ? styles.shellStudioDark : styles.shellThemeAdaptive;
  const viewportClass = isFullBleed ? styles.viewportFullBleed : styles.viewportScrollable;
  const instanceHostClass = isFullBleed
    ? styles.instanceHostFullBleed
    : styles.instanceHostScrollable;
  const fullscreenButtonLabel = isFullscreen ? 'Обычный режим' : 'Полный экран';

  return (
    <div className={`${styles.shell} ${shellThemeClass}`}>
      <header className={styles.topBar}>
        <div className={styles.leftControls}>
          <Link
            href="/rest"
            prefetch={false}
            className={styles.controlLink}
            aria-label="Игры — вернуться в каталог"
            onClick={exitFullscreenIfActive}
          >
            <ArrowLeft aria-hidden="true" className={styles.controlIcon} />
            <span className={styles.backLabel}>Игры</span>
          </Link>

          <div ref={switcherContainerRef} className={styles.switcherAnchor}>
            <button
              ref={switcherTriggerRef}
              type="button"
              className={styles.controlButton}
              aria-expanded={isSwitcherOpen}
              aria-haspopup="menu"
              aria-controls={switcherMenuId}
              aria-label="Быстрый переход между играми"
              onClick={toggleSwitcherMenu}
            >
              <LayoutCellsLarge aria-hidden="true" className={styles.controlIcon} />
              <span className={styles.switcherLabel}>Быстрый переход</span>
              <ChevronDown
                aria-hidden="true"
                className={
                  isSwitcherOpen
                    ? `${styles.switcherChevron} ${styles.switcherChevronOpen}`
                    : styles.switcherChevron
                }
              />
            </button>

            {isSwitcherOpen && (
              <div
                ref={switcherMenuRef}
                id={switcherMenuId}
                role="menu"
                aria-label="Список игр"
                className={styles.switcherPopover}
                onKeyDown={navigateSwitcherByKeyboard}
              >
                {PORTAL_GAMES.map((portalGame) => {
                  const isActiveGame = portalGame.id === activeGameId;
                  return (
                    <Link
                      key={portalGame.id}
                      href={portalGame.href}
                      prefetch={false}
                      role="menuitem"
                      data-active-game={isActiveGame ? 'true' : undefined}
                      className={
                        isActiveGame
                          ? `${styles.switcherOption} ${styles.switcherOptionActive}`
                          : styles.switcherOption
                      }
                      onClick={closeSwitcherMenu}
                    >
                      <Image
                        src={portalGame.previewImage}
                        alt=""
                        width={48}
                        height={27}
                        className={styles.switcherThumb}
                      />
                      <span className={styles.switcherMeta}>
                        <span className={styles.switcherTitle}>
                          {portalGame.title}
                          {isActiveGame && <span className={styles.visuallyHidden}> (текущая игра)</span>}
                        </span>
                        <span className={styles.switcherGenre}>{portalGame.genre}</span>
                      </span>
                      {isActiveGame && (
                        <Check aria-hidden="true" className={styles.switcherActiveIcon} />
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className={styles.titleCenter}>
          <span className={styles.gameTitle}>{activeGame?.title ?? 'Игровое окно'}</span>
          {activeGame && <span className={styles.gameGenre}>{activeGame.genre}</span>}
        </div>

        <div className={styles.rightControls}>
          <button
            type="button"
            className={`${styles.controlButton} ${styles.actionButton}`}
            aria-label="Перезагрузить игру"
            title="Перезагрузить игру"
            onClick={reloadActiveGame}
          >
            <ArrowsRotateLeft aria-hidden="true" className={styles.controlIcon} />
            <span className={styles.actionLabel}>Перезагрузить</span>
          </button>

          {activeGame && !isStandalonePopup && (
            <button
              type="button"
              className={styles.iconButton}
              aria-label="Открыть игру в отдельном окне"
              title="Отдельное окно"
              onClick={openActiveGameInPopup}
            >
              <ArrowUpRightFromSquare aria-hidden="true" className={styles.controlIcon} />
            </button>
          )}

          {canUseFullscreen && (
            <button
              type="button"
              className={`${styles.controlButton} ${styles.actionButton}`}
              aria-label="Полный экран"
              aria-pressed={isFullscreen}
              title={fullscreenButtonLabel}
              onClick={toggleFullscreenMode}
            >
              {isFullscreen ? (
                <ChevronsCollapseUpRight aria-hidden="true" className={styles.controlIcon} />
              ) : (
                <ChevronsExpandUpRight aria-hidden="true" className={styles.controlIcon} />
              )}
              <span className={styles.actionLabel}>{fullscreenButtonLabel}</span>
            </button>
          )}
        </div>
      </header>

      <main className={viewportClass}>
        <GameErrorBoundary
          gameTitle={activeGame?.title ?? 'Игра'}
          resetKey={`${pathname ?? ''}:${instanceKey}`}
          onRetry={reloadActiveGame}
        >
          <div key={instanceKey} className={instanceHostClass}>
            {children}
          </div>
        </GameErrorBoundary>
      </main>
    </div>
  );
}
