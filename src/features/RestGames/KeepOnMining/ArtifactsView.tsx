'use client';

import { ARTIFACTS } from './catalogData';
import { GameSprite } from './GameSprite';
import type { DerivedStats, GameSaveData } from './types';
import styles from './KeepOnMiningGame.module.css';

interface ArtifactsViewProps {
  save: GameSaveData;
  stats: DerivedStats;
}

export function ArtifactsView({ save, stats }: ArtifactsViewProps) {
  const bonusPct = Math.round((stats.artifactMultiplier - 1) * 100);

  return (
    <div className={styles.tabScrollArea}>
      <div className={styles.sectionInner}>
        <section className={styles.panelCard}>
          <div className={styles.panelHeaderRow}>
            <div>
              <h2 className={styles.panelTitle}>
                Артефакты ({save.foundArtifacts.length} / {ARTIFACTS.length})
              </h2>
              <p className={styles.panelSubtext}>
                Редкие реликвии появляются прямо внутри камней во время добычи. Все найденные артефакты работают пассивно.
              </p>
            </div>
            {bonusPct > 0 && (
              <span className={styles.menuStatPill} style={{ borderColor: 'color-mix(in srgb, var(--ag-accent) 35%, transparent)', color: 'var(--ag-accent)' }}>
                Усиление артефактов: +{bonusPct}%
              </span>
            )}
          </div>

          <div className={styles.artifactsGrid}>
            {ARTIFACTS.map((artifact) => {
              const found = save.foundArtifacts.includes(artifact.id);
              return (
                <article
                  key={artifact.id}
                  className={`${styles.artifactCard} ${found ? '' : styles.artifactCardLocked}`}
                >
                  <GameSprite
                    spriteKey={artifact.iconSprite}
                    size={56}
                    alt={found ? artifact.ruName : 'Неизвестный артефакт'}
                    className={found ? undefined : styles.artifactSilhouette}
                  />
                  <div style={{ fontSize: 'calc((var(--text-sm) + var(--text-base)) / 2)', fontWeight: 'var(--font-weight-semibold)', color: found ? 'var(--foreground)' : 'var(--muted)' }}>
                    {found ? artifact.ruName : '???'}
                  </div>
                  <p className={styles.panelSubtext} style={{ fontSize: 'var(--text-xs)' }}>
                    {found ? artifact.ruDesc : 'Скрыт в недрах камней'}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
