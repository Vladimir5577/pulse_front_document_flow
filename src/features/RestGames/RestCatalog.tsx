'use client';

import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ReactReduxContext } from 'react-redux';
import {
  PORTAL_GAME_CATEGORIES,
  PORTAL_GAMES,
  findPortalGameById,
  type PortalGameCategory,
  type PortalGameEntry,
  type PortalGameId,
} from './gamesRegistry';
import {
  openGameInDedicatedWindow,
  readRecentGames,
  readSavedProgressMap,
  type RecentGameEntry,
  type SavedGameProgressSummary,
} from './restProgress';
import styles from './RestCatalog.module.css';

type ActiveCategoryId = 'all' | PortalGameCategory;

type AuthStateSlice = {
  auth?: {
    user?: {
      id?: number | string | null;
    } | null;
  };
};

type ResolvedRecentGame = {
  entry: RecentGameEntry;
  game: PortalGameEntry;
  progress: SavedGameProgressSummary | null;
};

const MAX_RECENT_STRIP_GAMES = 3;
const COVER_IMAGE_SIZES = '(max-width: 640px) 100vw, (max-width: 1100px) 50vw, 33vw';

function getServerAccountSnapshot(): string | number | null {
  return null;
}

function useOptionalAccountId(): string | number | null {
  const reduxContext = useContext(ReactReduxContext);
  const store = reduxContext?.store ?? null;

  const subscribeToStore = useCallback(
    (onStoreChange: () => void) => {
      if (!store) {
        return () => undefined;
      }
      return store.subscribe(onStoreChange);
    },
    [store],
  );

  const readAccountIdSnapshot = useCallback((): string | number | null => {
    if (!store) {
      return null;
    }
    const rootState = store.getState() as AuthStateSlice | undefined;
    return rootState?.auth?.user?.id ?? null;
  }, [store]);

  return useSyncExternalStore(
    subscribeToStore,
    readAccountIdSnapshot,
    getServerAccountSnapshot,
  );
}

function ExternalWindowIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M6.5 3.25H3.75A1.25 1.25 0 0 0 2.5 4.5v7.75a1.25 1.25 0 0 0 1.25 1.25h7.75a1.25 1.25 0 0 0 1.25-1.25V9.5" />
      <path d="M9.5 2.5h4v4" />
      <path d="M13.5 2.5 7.75 8.25" />
    </svg>
  );
}

export function RestCatalog() {
  const accountId = useOptionalAccountId();
  const [selectedCategory, setSelectedCategory] = useState<ActiveCategoryId>('all');
  const [savedProgressMap, setSavedProgressMap] = useState<
    Record<PortalGameId, SavedGameProgressSummary> | null
  >(null);
  const [recentGames, setRecentGames] = useState<RecentGameEntry[]>([]);

  useEffect(() => {
    const syncPlayerActivity = () => {
      setSavedProgressMap(readSavedProgressMap(accountId));
      setRecentGames(readRecentGames(accountId));
    };

    const syncActivityOnVisibility = () => {
      if (!document.hidden) {
        syncPlayerActivity();
      }
    };

    syncPlayerActivity();
    window.addEventListener('storage', syncPlayerActivity);
    window.addEventListener('focus', syncPlayerActivity);
    document.addEventListener('visibilitychange', syncActivityOnVisibility);

    return () => {
      window.removeEventListener('storage', syncPlayerActivity);
      window.removeEventListener('focus', syncPlayerActivity);
      document.removeEventListener('visibilitychange', syncActivityOnVisibility);
    };
  }, [accountId]);

  const filteredGames = useMemo(() => {
    if (selectedCategory === 'all') {
      return PORTAL_GAMES;
    }
    return PORTAL_GAMES.filter((game) => game.category === selectedCategory);
  }, [selectedCategory]);

  const resolvedRecentGames = useMemo((): ResolvedRecentGame[] => {
    const resolvedEntries: ResolvedRecentGame[] = [];

    for (const entry of recentGames) {
      if (resolvedEntries.length >= MAX_RECENT_STRIP_GAMES) {
        break;
      }
      const game = findPortalGameById(entry.gameId);
      if (!game) {
        continue;
      }
      resolvedEntries.push({
        entry,
        game,
        progress: savedProgressMap ? (savedProgressMap[game.id] ?? null) : null,
      });
    }

    return resolvedEntries;
  }, [recentGames, savedProgressMap]);

  const launchDedicatedGameWindow = useCallback((game: PortalGameEntry) => {
    openGameInDedicatedWindow(game.href, game.id);
  }, []);

  return (
    <div className={styles.catalogPage}>
      <header className={styles.headerBar}>
        <div className={styles.headingGroup}>
          <h2 className={styles.pageTitle}>Игры</h2>
          <span
            className={styles.gameCount}
            aria-live="polite"
            aria-label={`Показано игр: ${filteredGames.length}`}
          >
            {filteredGames.length}
          </span>
        </div>

        <div
          className={styles.categoryGroup}
          role="group"
          aria-label="Фильтр по категориям игр"
        >
          {PORTAL_GAME_CATEGORIES.map((categoryOption) => {
            const isActiveCategory = selectedCategory === categoryOption.id;
            return (
              <button
                key={categoryOption.id}
                type="button"
                className={styles.categoryButton}
                aria-pressed={isActiveCategory}
                onClick={() => setSelectedCategory(categoryOption.id)}
              >
                {categoryOption.label}
              </button>
            );
          })}
        </div>
      </header>

      {resolvedRecentGames.length > 0 && (
        <section className={styles.recentSection} aria-labelledby="rest-recent-heading">
          <h3 id="rest-recent-heading" className={styles.sectionHeading}>
            Недавние
          </h3>
          <div className={styles.recentGrid}>
            {resolvedRecentGames.map(({ game, progress }) => {
              const recentProgressLabel =
                progress?.hasSave && progress.progressLabel
                  ? progress.progressLabel
                  : game.genre;
              return (
                <div key={game.id} className={styles.recentCard}>
                  <Link
                    href={game.href}
                    prefetch={false}
                    className={styles.recentLink}
                  >
                    <span className={styles.recentThumbnail}>
                      <Image
                        src={game.previewImage}
                        alt=""
                        fill
                        sizes="88px"
                        className={styles.recentThumbnailImage}
                      />
                    </span>
                    <span className={styles.recentMeta}>
                      <span className={styles.recentTitle}>{game.title}</span>
                      <span className={styles.recentSubtitle}>{recentProgressLabel}</span>
                    </span>
                  </Link>
                  <button
                    type="button"
                    className={styles.windowIconButton}
                    onClick={() => launchDedicatedGameWindow(game)}
                    title="Открыть в отдельном окне"
                    aria-label={`Открыть ${game.title} в отдельном окне`}
                  >
                    <ExternalWindowIcon />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section aria-label="Каталог игр">
        {filteredGames.length === 0 ? (
          <p className={styles.emptyMessage}>В этой категории пока нет игр.</p>
        ) : (
          <div className={styles.gamesGrid}>
            {filteredGames.map((game, gameIndex) => {
              const gameProgress = savedProgressMap
                ? (savedProgressMap[game.id] ?? null)
                : null;
              const hasSavedProgress = Boolean(gameProgress?.hasSave);
              const progressChipText =
                hasSavedProgress && gameProgress?.progressLabel
                  ? gameProgress.progressLabel
                  : null;

              return (
                <article key={game.id} className={styles.gameCard}>
                  <Link
                    href={game.href}
                    prefetch={false}
                    tabIndex={-1}
                    aria-hidden="true"
                    className={styles.coverLink}
                  >
                    <Image
                      src={game.previewImage}
                      alt=""
                      fill
                      sizes={COVER_IMAGE_SIZES}
                      priority={gameIndex < 4}
                      className={styles.coverImage}
                    />
                    {progressChipText && (
                      <span className={styles.progressChip}>{progressChipText}</span>
                    )}
                  </Link>

                  <div className={styles.cardBody}>
                    <div className={styles.cardMetaRow}>
                      <span className={styles.cardGenre}>{game.genre}</span>
                      {game.tags.length > 0 && (
                        <span className={styles.cardFeatureHint}>{game.tags[0]}</span>
                      )}
                    </div>
                    <h3 className={styles.cardTitle}>{game.title}</h3>
                    <p className={styles.cardDescription}>{game.description}</p>
                  </div>

                  <div className={styles.cardFooter}>
                    <Link
                      href={game.href}
                      prefetch={false}
                      aria-label={`${hasSavedProgress ? 'Продолжить' : 'Играть'}: ${game.title}`}
                      className={
                        hasSavedProgress
                          ? styles.launchButtonContinue
                          : styles.launchButton
                      }
                    >
                      {hasSavedProgress ? 'Продолжить' : 'Играть'}
                    </Link>
                    <button
                      type="button"
                      className={styles.windowIconButton}
                      onClick={() => launchDedicatedGameWindow(game)}
                      title="Открыть в отдельном окне"
                      aria-label={`Открыть ${game.title} в отдельном окне`}
                    >
                      <ExternalWindowIcon />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
