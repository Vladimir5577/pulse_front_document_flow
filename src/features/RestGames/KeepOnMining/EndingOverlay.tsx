'use client';

import { useState } from 'react';
import { formatGameNumber } from './formulas';
import { GameSprite } from './GameSprite';
import type { GameSaveData } from './types';
import styles from './KeepOnMiningGame.module.css';

interface EndingOverlayProps {
  save: GameSaveData;
  onForgeDiamondPickaxe: () => void;
  onContinueEndless: () => void;
}

export function EndingOverlay({
  save,
  onForgeDiamondPickaxe,
  onContinueEndless,
}: EndingOverlayProps) {
  const [isForged, setIsForged] = useState(save.craftedPickaxes.includes(14));

  const handleForge = () => {
    onForgeDiamondPickaxe();
    setIsForged(true);
  };

  return (
    <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label="Финал игры">
      <div className={styles.modalPanel} style={{ textAlign: 'center', alignItems: 'center' }}>
        {!isForged ? (
          <>
            <h2 className={styles.menuTitle} style={{ fontSize: '1.75rem' }}>
              Большой Камень разрушен!
            </h2>
            <p className={styles.panelSubtext}>
              Из глубин Большого Камня выпали три чистейших алмаза. Соедините их, чтобы выковать легендарную Алмазную Кирку!
            </p>
            <div className={styles.endingDiamondRow}>
              <GameSprite spriteKey="diamond" size={76} alt="Алмаз 1" />
              <GameSprite spriteKey="diamond" size={92} alt="Алмаз 2" />
              <GameSprite spriteKey="diamond" size={76} alt="Алмаз 3" />
            </div>
            <button type="button" className={styles.diamondActionBtn} style={{ padding: '0.85rem 1.8rem', fontSize: '1rem' }} onClick={handleForge}>
              Выковать Алмазную Кирку!
            </button>
          </>
        ) : (
          <>
            <GameSprite spriteKey="pickaxe_14" size={118} alt="Алмазная Кирка" />
            <h2 className={styles.menuTitle} style={{ fontSize: '1.85rem' }}>
              ГУП ДНР КОПАТЕЛЬ — Пройдено!
            </h2>
            <p className={styles.panelSubtext}>
              Алмазная Кирка выкована и экипирована! Вы можете продолжить добычу, собрать все артефакты и покорять бесконечные улучшения.
            </p>
            <div className={styles.menuStatsStrip}>
              <span className={styles.menuStatPill}>
                Сессий: <strong>{formatGameNumber(save.stats.miningSessions)}</strong>
              </span>
              <span className={styles.menuStatPill}>
                Камней добыто: <strong>{formatGameNumber(save.stats.totalRocksMined)}</strong>
              </span>
              <span className={styles.menuStatPill}>
                Артефактов: <strong>{save.foundArtifacts.length} / 14</strong>
              </span>
            </div>
            <button type="button" className={styles.primaryActionBtn} onClick={onContinueEndless}>
              Продолжить добычу!
            </button>
          </>
        )}
      </div>
    </div>
  );
}
