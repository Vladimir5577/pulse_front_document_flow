'use client';

import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { requestLeaderboard } from '@/redux/restGames/restGamesSlice';
import { ACHIEVEMENTS, ORE_BY_KIND, ORE_ORDER } from './catalogData';
import { formatGameNumber } from './formulas';
import { GameSprite } from './GameSprite';
import { TOTAL_FINITE_SKILL_PURCHASES } from './skillTreeData';
import type { DerivedStats, GameSaveData } from './types';
import styles from './KeepOnMiningGame.module.css';

interface StatsModalProps {
  save: GameSaveData;
  stats: DerivedStats;
  onClose: () => void;
}

type StatsModalTab = 'stats' | 'achievements' | 'leaderboard';

function formatPlayTime(seconds: number): string {
  const total = Math.floor(Math.max(0, seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs} ч ${mins} м ${secs} с`;
  }
  return `${mins} м ${secs} с`;
}

export function StatsModal({ save, stats, onClose }: StatsModalProps) {
  const [tab, setTab] = useState<StatsModalTab>('stats');
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((state) => Boolean(state.auth.accessToken));
  const leaderboard = useAppSelector((state) => state.restGames.leaders.kopatel);

  useEffect(() => {
    if (tab === 'leaderboard' && isAuthenticated) {
      void dispatch(requestLeaderboard({ game: 'kopatel' }));
    }
  }, [dispatch, isAuthenticated, tab]);

  useEffect(() => {
    const closeModalOnEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', closeModalOnEscapeKey);
    return () => {
      window.removeEventListener('keydown', closeModalOnEscapeKey);
    };
  }, [onClose]);

  const unlockedSet = new Set(save.unlockedAchievements);

  return (
    <div
      className={styles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label="Статистика и достижения"
      onClick={onClose}
    >
      <div className={styles.modalPanel} onClick={(event) => event.stopPropagation()}>
        <div className={styles.panelHeaderRow}>
          <h2 className={styles.panelTitle}>Статистика и достижения</h2>
          <button type="button" className={styles.secondaryBtn} onClick={onClose}>
            Закрыть
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          <button
            type="button"
            className={`${styles.hubTabBtn} ${tab === 'stats' ? styles.hubTabBtnActive : ''}`}
            onClick={() => setTab('stats')}
          >
            Статистика
          </button>
          <button
            type="button"
            className={`${styles.hubTabBtn} ${tab === 'achievements' ? styles.hubTabBtnActive : ''}`}
            onClick={() => setTab('achievements')}
          >
            Достижения ({save.unlockedAchievements.length} / {ACHIEVEMENTS.length})
          </button>
          <button
            type="button"
            className={`${styles.hubTabBtn} ${tab === 'leaderboard' ? styles.hubTabBtnActive : ''}`}
            onClick={() => setTab('leaderboard')}
          >
            Рейтинг портала
          </button>
        </div>

        {tab === 'stats' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <div>
              <div style={{ fontSize: 'calc((var(--text-xs) + var(--text-sm)) / 2)', fontWeight: 'var(--font-weight-extrabold)', color: 'var(--muted)', marginBottom: '0.45rem' }}>
                Общий прогресс
              </div>
              <div className={styles.statsGrid}>
                <div className={styles.statItem}><span>Сессий добычи</span><strong>{formatGameNumber(save.stats.miningSessions)}</strong></div>
                <div className={styles.statItem}><span>Время добычи</span><strong>{formatPlayTime(save.stats.timeSpentMining)}</strong></div>
                <div className={styles.statItem}><span>Всего камней добыто</span><strong>{formatGameNumber(save.stats.totalRocksMined)}</strong></div>
                <div className={styles.statItem}><span>Всего руды добыто</span><strong>{formatGameNumber(save.stats.oresMined)}</strong></div>
                <div className={styles.statItem}><span>Слитков переплавлено</span><strong>{formatGameNumber(save.stats.barsCrafted)}</strong></div>
                <div className={styles.statItem}><span>Слитков из Шахты</span><strong>{formatGameNumber(save.stats.barsMinedTheMine)}</strong></div>
                <div className={styles.statItem}><span>Ударов киркой</span><strong>{formatGameNumber(save.stats.pickaxeHits)}</strong></div>
                <div className={styles.statItem}><span>2X ударов силы</span><strong>{formatGameNumber(save.stats.doublePickaxePowerHits)}</strong></div>
                <div className={styles.statItem}><span>Мгновенных добыч</span><strong>{formatGameNumber(save.stats.instaMinePickaxeHits)}</strong></div>
                <div className={styles.statItem}><span>Ударов молнии</span><strong>{formatGameNumber(save.stats.lightningStrikes)}</strong></div>
                <div className={styles.statItem}><span>Взрывов динамита</span><strong>{formatGameNumber(save.stats.dynamiteExplosions)}</strong></div>
                <div className={styles.statItem}><span>Плазменных сфер</span><strong>{formatGameNumber(save.stats.plasmaBallsSpawned)}</strong></div>
                <div className={styles.statItem}><span>Улучшений древа</span><strong>{stats.totalFiniteSkillPurchases} / {TOTAL_FINITE_SKILL_PURCHASES}</strong></div>
                <div className={styles.statItem}><span>Текущий уровень</span><strong>{save.level}</strong></div>
              </div>
            </div>

            <div>
              <div style={{ fontSize: 'calc((var(--text-xs) + var(--text-sm)) / 2)', fontWeight: 'var(--font-weight-extrabold)', color: 'var(--muted)', marginBottom: '0.45rem' }}>
                Таланты и события
              </div>
              <div className={styles.statsGrid}>
                <div className={styles.statItem}><span>Выпито зелий</span><strong>{formatGameNumber(save.stats.potionsDrank)}</strong></div>
                <div className={styles.statItem}><span>Открыто сундуков</span><strong>{formatGameNumber(save.stats.chestsOpened)}</strong></div>
                <div className={styles.statItem}><span>Золотых сундуков</span><strong>{formatGameNumber(save.stats.goldenChestsOpened)}</strong></div>
                <div className={styles.statItem}><span>Срабатываний молота</span><strong>{formatGameNumber(save.stats.hammersSpawned)}</strong></div>
                <div className={styles.statItem}><span>Шквалов Зевса</span><strong>{formatGameNumber(save.stats.zeusTriggers)}</strong></div>
                <div className={styles.statItem}><span>Побед D100 (×5)</span><strong>{formatGameNumber(save.stats.d100Rolls)}</strong></div>
              </div>
            </div>

            <div>
              <div style={{ fontSize: 'calc((var(--text-xs) + var(--text-sm)) / 2)', fontWeight: 'var(--font-weight-extrabold)', color: 'var(--muted)', marginBottom: '0.45rem' }}>
                Добыто рудных камней (жилы / полные)
              </div>
              <div className={styles.statsGrid}>
                {ORE_ORDER.map((ore) => {
                  const def = ORE_BY_KIND[ore];
                  return (
                    <div key={ore} className={styles.statItem}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: def.color }}>
                        <GameSprite spriteKey={def.barSprite} size={18} />
                        {def.ruName}
                      </span>
                      <strong>
                        {formatGameNumber(save.stats.chunkMined[ore])} / {formatGameNumber(save.stats.fullMined[ore])}
                      </strong>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'achievements' && (
          <div className={styles.achievementsGrid}>
            {ACHIEVEMENTS.map((achievement) => {
              const unlocked = unlockedSet.has(achievement.id);
              return (
                <div
                  key={achievement.id}
                  className={`${styles.achievementCard} ${unlocked ? '' : styles.achievementCardLocked}`}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <strong style={{ fontSize: 'var(--text-sm)', color: unlocked ? 'var(--success-soft-foreground)' : 'var(--ag-ink-secondary)' }}>
                      {achievement.ruTitle}
                    </strong>
                    <span style={{ fontSize: 'var(--text-xs)', fontWeight: 'var(--font-weight-extrabold)', color: unlocked ? 'var(--success)' : 'var(--muted)' }}>
                      {unlocked ? 'Открыто' : 'Закрыто'}
                    </span>
                  </div>
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--ag-ink-secondary)' }}>{achievement.ruDesc}</span>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'leaderboard' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <p className={styles.panelSubtext}>
              Рекорд портала Пульс учитывает общее количество добытых камней в «ГУП ДНР КОПАТЕЛЬ».
            </p>
            {!isAuthenticated ? (
              <div className={styles.skillCostRow}>
                <span>
                  Войдите в аккаунт портала Пульс, чтобы сохранять свои рекорды и просматривать общий рейтинг сотрудников.
                </span>
              </div>
            ) : (
              <>
                {leaderboard.personal != null && (
                  <div className={styles.skillCostRow}>
                    <span>Ваш рекорд на портале</span>
                    <strong style={{ color: 'var(--foreground)' }}>{leaderboard.personal.toLocaleString('ru-RU')} камней</strong>
                  </div>
                )}
                {leaderboard.items.length > 0 ? (
                  <table className={styles.summaryTable}>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Сотрудник</th>
                        <th>Добыто камней</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboard.items.map((entry, rowIndex) => (
                        <tr key={`${entry.name}-${rowIndex}`}>
                          <td>{rowIndex + 1}</td>
                          <td>{entry.name}</td>
                          <td style={{ fontWeight: 'var(--font-weight-semibold)', color: 'var(--foreground)' }}>
                            {entry.score.toLocaleString('ru-RU')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : leaderboard.status === 'error' ? (
                  <div className={styles.skillCostRow}>
                    <span>Рейтинг временно недоступен</span>
                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      onClick={() => {
                        if (isAuthenticated) {
                          void dispatch(requestLeaderboard({ game: 'kopatel' }));
                        }
                      }}
                    >
                      Обновить
                    </button>
                  </div>
                ) : (
                  <p className={styles.panelSubtext}>
                    {leaderboard.status === 'loaded'
                      ? 'Пока нет сохранённых рекордов. Проведите первую сессию добычи!'
                      : 'Загрузка рейтинга...'}
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
