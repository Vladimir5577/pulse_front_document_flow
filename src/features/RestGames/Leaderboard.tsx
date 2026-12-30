'use client';

import { useEffect, useMemo } from 'react';
import { Button } from '@heroui/react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { requestLeaderboard } from '@/redux/restGames/restGamesSlice';
import type { Game } from './types';
import styles from './RestGames.module.css';

export function Leaderboard({ game }: { game: Game }) {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((state) => Boolean(state.auth.accessToken));
  const currentUser = useAppSelector((state) => state.auth.user);
  const leaderboardState = useAppSelector((state) => state.restGames.leaders[game]);
  const scoreRows = leaderboardState.items;
  const personalRecord = leaderboardState.personal;
  const loadStatus = leaderboardState.status;
  const isEloRating = game === 'backgammon' || game === 'hate';

  const currentUserDisplayName = useMemo(() => {
    if (!currentUser) {
      return null;
    }
    const fullName = `${currentUser.lastname ?? ''} ${currentUser.firstname ?? ''}`.trim();
    if (fullName.length > 0) {
      return fullName;
    }
    const login = typeof currentUser.login === 'string' ? currentUser.login.trim() : '';
    if (login.length > 0) {
      return login;
    }
    return currentUser.id != null ? String(currentUser.id) : null;
  }, [currentUser]);

  useEffect(() => {
    if (isAuthenticated) {
      void dispatch(requestLeaderboard({ game }));
    }
  }, [dispatch, game, isAuthenticated]);

  const reloadLeaderboard = () => {
    if (isAuthenticated) {
      void dispatch(requestLeaderboard({ game }));
    }
  };

  return (
    <aside className={styles.leaderboard} aria-label="Таблица лидеров">
      <div className={styles.leaderboardHeader}>
        <h2>{isEloRating ? 'Рейтинг Elo' : 'Рекорды'}</h2>
        {isAuthenticated && personalRecord != null && (
          <span className={styles.personalBadge}>
            {isEloRating ? 'Вы:' : 'Личный:'}{' '}
            <strong>{personalRecord.toLocaleString('ru-RU')}</strong>
          </span>
        )}
      </div>

      {!isAuthenticated ? (
        <p className={styles.leaderboardStatus}>
          Войдите в аккаунт, чтобы сохранять рекорды на портале.
        </p>
      ) : (
        <>
          {scoreRows.length > 0 && (
            <ol className={styles.leaderboardList}>
              {scoreRows.map((entry, rankIndex) => {
                const rankNumber = rankIndex + 1;
                const isCurrentUser =
                  currentUserDisplayName !== null && entry.name === currentUserDisplayName;
                return (
                  <li
                    key={`${rankNumber}-${entry.name}`}
                    className={styles.leaderboardRow}
                    data-current-user={isCurrentUser ? 'true' : undefined}
                    data-top-rank={rankNumber <= 3 ? String(rankNumber) : undefined}
                  >
                    <span className={styles.leaderboardRank}>{rankNumber}</span>
                    <span className={styles.leaderboardName}>{entry.name}</span>
                    <strong className={styles.leaderboardScore}>
                      {entry.score.toLocaleString('ru-RU')}
                    </strong>
                  </li>
                );
              })}
            </ol>
          )}

          {loadStatus === 'error' ? (
            <div className={styles.leaderboardErrorBox}>
              <p className={styles.leaderboardStatus}>Рейтинг временно недоступен.</p>
              <Button
                size="sm"
                variant="secondary"
                className={styles.leaderboardRetryButton}
                onPress={reloadLeaderboard}
              >
                Обновить
              </Button>
            </div>
          ) : (
            scoreRows.length === 0 && (
              <p className={styles.leaderboardStatus}>
                {loadStatus === 'loaded' ? 'Пока нет результатов.' : 'Загрузка…'}
              </p>
            )
          )}
        </>
      )}
    </aside>
  );
}
