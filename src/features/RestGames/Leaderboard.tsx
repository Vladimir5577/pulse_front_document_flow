'use client';

import { useEffect } from 'react';
import { Button } from '@heroui/react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { requestLeaderboard } from '@/redux/restGames/restGamesSlice';
import type { Game } from './types';
import styles from './RestGames.module.css';

export function Leaderboard({ game }: { game: Game }) {
  const dispatch = useAppDispatch();
  const authenticated = useAppSelector(state => Boolean(state.auth.accessToken));
  const { items, personal, status } = useAppSelector(state => state.restGames.leaders[game]);

  useEffect(() => {
    if (authenticated) void dispatch(requestLeaderboard({ game }));
  }, [authenticated, dispatch, game]);

  return (
    <aside className={styles.leaderboard} aria-label="Таблица лидеров">
      <h2>{game === 'backgammon' ? 'Рейтинг Elo' : 'Рекорды'}</h2>
      {personal != null && (
        <p>{game === 'backgammon' ? 'Ваш рейтинг' : 'Ваш рекорд'} <strong>{personal.toLocaleString('ru-RU')}</strong></p>
      )}
      {items.length > 0 && (
        <ol>
          {items.map(({ name, score }, index) => (
            <li key={index}><span>{name}</span><strong>{score.toLocaleString('ru-RU')}</strong></li>
          ))}
        </ol>
      )}
      {status === 'error' ? (
        <>
          <p>Рейтинг недоступен.</p>
          <Button size="sm" variant="secondary" onPress={() => void dispatch(requestLeaderboard({ game }))}>
            Обновить
          </Button>
        </>
      ) : items.length === 0 && (
        <p>{status === 'loaded' ? 'Пока нет результатов' : 'Загрузка…'}</p>
      )}
    </aside>
  );
}
