'use client';

import { ORE_BY_KIND, ORE_ORDER } from './catalogData';
import {
  computeMineChances,
  computeNextMineBarsMined,
  formatGameNumber,
  hasArtifact,
  hasTalent,
} from './formulas';
import { GameSprite } from './GameSprite';
import type { ActiveSignBuff, DerivedStats, GameSaveData, OreKind } from './types';
import styles from './KeepOnMiningGame.module.css';

interface TheMineViewProps {
  save: GameSaveData;
  stats: DerivedStats;
  effectiveCycleTime: number;
  effectiveBarsPerCycle: number;
  activeSignBuff: ActiveSignBuff | null;
  signRemainingSec: number;
  isSpeedBoostActive: boolean;
  lastMineDrop: { ore: OreKind; amount: number; isDouble: boolean } | null;
  onUnlockMine: () => void;
  onUpgradeMineTime: () => void;
  onUpgradeMineBars: () => void;
}

const MINE_UNLOCK_GOLD_COST = 500;
const MINE_MIN_CYCLE_SECONDS = 0.5;

function describeSignBuff(buff: ActiveSignBuff): string {
  switch (buff.kind) {
    case 'fasterMine':
      return `Шахта работает на ${(buff.amount * 100).toFixed(1)}% быстрее`;
    case 'moreMaterials':
      return `+${Math.round(buff.amount)} дополнительных слитков за цикл`;
    case 'doubleMaterialsChance':
      return `+${Math.round(buff.amount)}% шанс двойной добычи слитков`;
    case 'tripleSpeedChance':
      return `${Math.round(buff.amount)}% шанс тройной скорости цикла`;
  }
}

export function TheMineView({
  save,
  stats,
  effectiveCycleTime,
  effectiveBarsPerCycle,
  activeSignBuff,
  signRemainingSec,
  isSpeedBoostActive,
  lastMineDrop,
  onUnlockMine,
  onUpgradeMineTime,
  onUpgradeMineBars,
}: TheMineViewProps) {
  const goldOre = ORE_BY_KIND.gold;

  if (!save.mine.unlocked) {
    const canUnlock = save.bars.gold >= MINE_UNLOCK_GOLD_COST;
    return (
      <div className={styles.tabScrollArea}>
        <div className={styles.sectionInner}>
          <section className={styles.panelCard} style={{ alignItems: 'center', textAlign: 'center', padding: '2rem 1.5rem' }}>
            <GameSprite spriteKey="mine" size={110} alt="Шахта" />
            <h2 className={styles.panelTitle}>Пассивная Шахта</h2>
            <p className={styles.panelSubtext} style={{ maxWidth: '52ch' }}>
              Откройте Шахту, чтобы автоматически добывать готовые слитки всех открытых руд,
              пока вы изучаете улучшения, наковальню и таланты.
            </p>
            <div className={styles.skillCostRow} style={{ width: 'min(340px, 100%)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <GameSprite spriteKey={goldOre.barSprite} size={22} alt={goldOre.ruName} />
                <span>Золотые слитки</span>
              </span>
              <span className={canUnlock ? styles.costOk : styles.costShort}>
                {formatGameNumber(save.bars.gold)} / {MINE_UNLOCK_GOLD_COST}
              </span>
            </div>
            <button
              type="button"
              className={styles.goldActionBtn}
              disabled={!canUnlock}
              onClick={onUnlockMine}
            >
              Открыть Шахту ({MINE_UNLOCK_GOLD_COST} золота)
            </button>
          </section>
        </div>
      </div>
    );
  }

  const chances = computeMineChances(stats);
  const progressPct = Math.min(100, Math.max(0, (save.mine.elapsed / Math.max(0.1, effectiveCycleTime)) * 100));
  const isMineSpeedMaxed = save.mine.miningTime <= MINE_MIN_CYCLE_SECONDS;
  const nextBaseMiningTime = Math.max(
    MINE_MIN_CYCLE_SECONDS,
    save.mine.miningTime - save.mine.miningTime / 18,
  );
  const canUpgradeTime = !isMineSpeedMaxed && save.bars.gold >= save.mine.mineTimePrice;
  const canUpgradeBars = save.bars.gold >= save.mine.mineMaterialsPrice;
  const hasSignTalent = hasTalent(save, 'itsASign');
  const hasSkilledMiners = hasTalent(save, 'skilledMiners');
  const hasAncientDevice = hasArtifact(save, 'ancientDevice');
  const nextBaseBarsPerCycle = computeNextMineBarsMined(save.mine.barsMined);
  const signExtraBars =
    hasSignTalent && activeSignBuff?.kind === 'moreMaterials'
      ? Math.round(activeSignBuff.amount)
      : 0;
  const worthMultiplier = Math.max(1, Math.floor(stats.materialsTotalWorth));
  const nextEffectiveBarsPerCycle = Math.max(
    1,
    Math.round((nextBaseBarsPerCycle + signExtraBars) * worthMultiplier),
  );

  const signMin = Math.floor(signRemainingSec / 60);
  const signSec = Math.floor(signRemainingSec % 60);

  return (
    <div className={styles.tabScrollArea}>
      <div className={styles.sectionInner}>
        <div className={styles.mineGrid}>
          <section className={styles.panelCard}>
            <div className={styles.panelHeaderRow}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                <GameSprite spriteKey="mine" size={68} alt="Шахта" />
                <div>
                  <h2 className={styles.panelTitle}>Шахта работает</h2>
                  <p className={styles.panelSubtext}>
                    Цикл: <strong>{effectiveCycleTime.toFixed(2)} с</strong> • Выход:{' '}
                    <strong>{formatGameNumber(effectiveBarsPerCycle)}</strong> слитков
                  </p>
                </div>
              </div>
              {isSpeedBoostActive && (
                <span className={styles.menuStatPill} style={{ borderColor: 'var(--success)', color: 'var(--success-soft-foreground)' }}>
                  Ускорение цикла активно!
                </span>
              )}
            </div>

            <div className={styles.mineProgressTrack}>
              <div className={styles.mineProgressFill} style={{ width: `${progressPct}%` }} />
            </div>

            <div className={styles.panelHeaderRow} style={{ fontSize: 'calc((var(--text-xs) + var(--text-sm)) / 2)', color: 'var(--ag-ink-secondary)' }}>
              <span>Всего добыто Шахтой: {formatGameNumber(save.stats.barsMinedTheMine)} слитков</span>
              {lastMineDrop && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: 'var(--foreground)', fontWeight: 'var(--font-weight-semibold)' }}>
                  <GameSprite spriteKey={ORE_BY_KIND[lastMineDrop.ore].barSprite} size={18} />
                  +{formatGameNumber(lastMineDrop.amount)} {ORE_BY_KIND[lastMineDrop.ore].ruName}
                  {lastMineDrop.isDouble ? ' (2X!)' : ''}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              {hasSkilledMiners && (
                <span className={styles.menuStatPill}>Опытные шахтёры: 10% 2X скорость / 8% 2X слитки</span>
              )}
              {hasAncientDevice && (
                <span className={styles.menuStatPill}>
                  Древнее устройство: +{(5 * stats.artifactMultiplier).toFixed(1)}% к скорости
                </span>
              )}
            </div>
          </section>

          <section className={styles.panelCard}>
            <h3 className={styles.panelTitle}>Улучшения Шахты</h3>

            <div className={styles.statCompareBox}>
              <div className={styles.panelHeaderRow}>
                <div>
                  <div style={{ fontWeight: 'var(--font-weight-extrabold)', color: 'var(--foreground)' }}>Ускорить добычу</div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--muted)' }}>
                    {isMineSpeedMaxed
                      ? 'Базовое время достигло предела: 0.50 с'
                      : `Базовое время: ${save.mine.miningTime.toFixed(2)} с → ${nextBaseMiningTime.toFixed(2)} с`}
                  </div>
                </div>
                <button
                  type="button"
                  className={styles.primaryActionBtn}
                  style={{ padding: '0.5rem 0.9rem', fontSize: 'calc((var(--text-xs) + var(--text-sm)) / 2)' }}
                  disabled={!canUpgradeTime}
                  onClick={onUpgradeMineTime}
                >
                  {isMineSpeedMaxed ? (
                    'Максимум (0.50 с)'
                  ) : (
                    <>
                      <GameSprite spriteKey={goldOre.barSprite} size={18} />
                      {formatGameNumber(save.mine.mineTimePrice)}
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className={styles.statCompareBox}>
              <div className={styles.panelHeaderRow}>
                <div>
                  <div style={{ fontWeight: 'var(--font-weight-extrabold)', color: 'var(--foreground)' }}>Больше слитков</div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--muted)' }}>
                    Базово за цикл: {formatGameNumber(save.mine.barsMined)} →{' '}
                    {formatGameNumber(nextBaseBarsPerCycle)} слитков
                    {nextEffectiveBarsPerCycle !== nextBaseBarsPerCycle
                      ? ` (выход: ${formatGameNumber(effectiveBarsPerCycle)} → ${formatGameNumber(nextEffectiveBarsPerCycle)})`
                      : ''}
                  </div>
                </div>
                <button
                  type="button"
                  className={styles.primaryActionBtn}
                  style={{ padding: '0.5rem 0.9rem', fontSize: 'calc((var(--text-xs) + var(--text-sm)) / 2)' }}
                  disabled={!canUpgradeBars}
                  onClick={onUpgradeMineBars}
                >
                  <GameSprite spriteKey={goldOre.barSprite} size={18} />
                  {formatGameNumber(save.mine.mineMaterialsPrice)}
                </button>
              </div>
            </div>
          </section>
        </div>

        {hasSignTalent && activeSignBuff && (
          <section className={styles.panelCard} style={{ borderColor: 'color-mix(in srgb, var(--warning) 45%, transparent)' }}>
            <div className={styles.panelHeaderRow}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                <GameSprite spriteKey="sign3" size={54} alt="Знак усиления" />
                <div>
                  <h3 className={styles.panelTitle}>Это Знак! — Активное усиление</h3>
                  <p className={styles.panelSubtext} style={{ color: 'var(--ag-accent)', fontWeight: 'var(--font-weight-semibold)' }}>
                    {describeSignBuff(activeSignBuff)}
                  </p>
                </div>
              </div>
              <span className={styles.menuStatPill}>
                Смена через {String(signMin).padStart(2, '0')}:{String(signSec).padStart(2, '0')}
              </span>
            </div>
          </section>
        )}

        <section className={styles.panelCard}>
          <h3 className={styles.panelTitle}>Шансы выпадения слитков</h3>
          <div className={styles.chanceGrid}>
            {ORE_ORDER.filter((ore) => stats.unlockedOres.includes(ore)).map((ore) => {
              const oreDefinition = ORE_BY_KIND[ore];
              return (
                <div key={ore} className={styles.chanceChip}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <GameSprite spriteKey={oreDefinition.barSprite} size={20} alt={oreDefinition.ruName} />
                    <span style={{ color: oreDefinition.color }}>{oreDefinition.ruName}</span>
                  </span>
                  <span>{chances[ore].toFixed(1)}%</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
