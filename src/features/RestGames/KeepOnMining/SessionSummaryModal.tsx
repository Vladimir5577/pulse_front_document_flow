'use client';

import { useEffect } from 'react';
import { ARTIFACT_BY_ID, ORE_BY_KIND, ORE_ORDER } from './catalogData';
import { formatGameNumber } from './formulas';
import { GameSprite } from './GameSprite';
import type { DerivedStats, GameSaveData, SessionSummary } from './types';
import styles from './KeepOnMiningGame.module.css';

interface SessionSummaryModalProps {
  summary: SessionSummary;
  save: GameSaveData;
  stats: DerivedStats;
  onOpenHub: () => void;
  onMineAgain: () => void;
}

export function SessionSummaryModal({
  summary,
  save,
  stats,
  onOpenHub,
  onMineAgain,
}: SessionSummaryModalProps) {
  useEffect(() => {
    const closeSummaryOnEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onOpenHub();
      }
    };
    window.addEventListener('keydown', closeSummaryOnEscapeKey);
    return () => {
      window.removeEventListener('keydown', closeSummaryOnEscapeKey);
    };
  }, [onOpenHub]);

  const artifact = summary.artifactFound ? ARTIFACT_BY_ID[summary.artifactFound] : null;
  const visibleOres = ORE_ORDER.filter(
    (ore) =>
      stats.unlockedOres.includes(ore) ||
      summary.oresGathered[ore] > 0 ||
      summary.barsCrafted[ore] > 0,
  );

  return (
    <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label="Итоги сессии добычи">
      <div className={styles.modalPanel}>
        <div className={styles.panelHeaderRow}>
          <div>
            <h2 className={styles.panelTitle}>Итоги сессии добычи</h2>
            <p className={styles.panelSubtext}>
              Плавка: {stats.oresPerBar} руды → 1 слиток • Добыто камней: {formatGameNumber(summary.rocksMined)}
            </p>
          </div>
          <span className={styles.menuStatPill}>Уровень {save.level}</span>
        </div>

        {artifact && (
          <div
            className={styles.skillCostRow}
            style={{
              borderColor: 'rgba(250, 204, 21, 0.7)',
              background: 'rgba(245, 158, 11, 0.16)',
              gap: '0.75rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
              <GameSprite spriteKey={artifact.iconSprite} size={46} alt={artifact.ruName} />
              <div>
                <div style={{ color: '#f3f5f8', fontWeight: 650 }}>Найден артефакт: {artifact.ruName}</div>
                <div style={{ fontSize: '0.78rem', color: '#e2e8f0' }}>{artifact.ruDesc}</div>
              </div>
            </div>
          </div>
        )}

        {summary.d100Roll !== null && (
          <div
            className={styles.skillCostRow}
            style={{
              borderColor: summary.d100Multiplied ? '#4ade80' : 'rgba(129, 140, 248, 0.45)',
              background: summary.d100Multiplied ? 'rgba(34, 197, 94, 0.16)' : 'rgba(49, 46, 129, 0.25)',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <GameSprite spriteKey="d100" size={28} alt="D100" />
              <span>Бросок D100: выпало <strong>{summary.d100Roll}</strong></span>
            </span>
            <span style={{ fontWeight: 800, color: summary.d100Multiplied ? '#4ade80' : '#94a3b8' }}>
              {summary.d100Multiplied ? 'ВСЯ РУДА ×5!' : 'Нужно 1, 10 или 100'}
            </span>
          </div>
        )}

        <table className={styles.summaryTable}>
          <thead>
            <tr>
              <th>Материал</th>
              <th>Руда</th>
              <th>Слитки</th>
              <th>Всего слитков</th>
            </tr>
          </thead>
          <tbody>
            {visibleOres.map((ore) => {
              const def = ORE_BY_KIND[ore];
              const gathered = Math.floor(summary.oresGathered[ore]);
              const smelted = summary.barsCrafted[ore];
              return (
                <tr key={ore}>
                  <td>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.42rem', fontWeight: 700, color: def.color }}>
                      <GameSprite spriteKey={def.barSprite} size={22} alt={def.ruName} />
                      {def.ruName}
                    </span>
                  </td>
                  <td>{formatGameNumber(gathered)}</td>
                  <td style={{ color: smelted > 0 ? '#4ade80' : '#94a3b8', fontWeight: 800 }}>
                    +{formatGameNumber(smelted)}
                  </td>
                  <td style={{ fontWeight: 700 }}>{formatGameNumber(save.bars[ore])}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className={styles.menuStatsStrip}>
          <span className={styles.menuStatPill}>
            Опыт: +{formatGameNumber(Math.round(summary.xpGathered * 100))} XP
          </span>
          {summary.levelsGained > 0 && (
            <span className={styles.menuStatPill} style={{ borderColor: '#4ade80', color: '#86efac' }}>
              Новых уровней: +{summary.levelsGained}
            </span>
          )}
          {summary.talentPointsGained > 0 && (
            <span className={styles.menuStatPill} style={{ borderColor: 'rgba(122, 162, 255, 0.38)', color: '#dbeafe' }}>
              Очков талантов: +{summary.talentPointsGained}
            </span>
          )}
        </div>

        <div className={styles.summaryActions}>
          <button type="button" className={styles.goldActionBtn} onClick={onOpenHub}>
            К улучшениям
          </button>
          <button type="button" className={styles.primaryActionBtn} onClick={onMineAgain}>
            Добывать снова!
          </button>
        </div>
      </div>
    </div>
  );
}
