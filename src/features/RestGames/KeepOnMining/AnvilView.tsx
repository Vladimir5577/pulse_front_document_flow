'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ORE_BY_KIND, PICKAXE_BY_ID, PICKAXES } from './catalogData';
import { computePickaxeCost, formatGameNumber, hasTalent } from './formulas';
import { GameSprite } from './GameSprite';
import type { GameSaveData } from './types';
import styles from './KeepOnMiningGame.module.css';

interface AnvilViewProps {
  save: GameSaveData;
  onCraftPickaxe: (pickaxeId: number) => void;
  onEquipPickaxe: (pickaxeId: number) => void;
  onCyclePickaxeSkin: (pickaxeId: number, direction: -1 | 1) => void;
  onStartCraftSound: () => void;
}

const CRAFT_HOLD_MS = 2400;

function formatDelta(delta: number, lowerIsBetter: boolean, suffix = ''): {
  text: string;
  color: string;
} {
  if (Math.abs(delta) < 0.0005) {
    return { text: 'без изменений', color: '#94a3b8' };
  }
  const isBetter = lowerIsBetter ? delta < 0 : delta > 0;
  const sign = delta > 0 ? '+' : '';
  return {
    text: `${sign}${delta.toFixed(lowerIsBetter ? 3 : 2)}${suffix}`,
    color: isBetter ? '#4ade80' : '#fb7185',
  };
}

export function AnvilView({
  save,
  onCraftPickaxe,
  onEquipPickaxe,
  onCyclePickaxeSkin,
  onStartCraftSound,
}: AnvilViewProps) {
  const [selectedId, setSelectedId] = useState<number>(save.equippedPickaxeId);
  const [holdProgress, setHoldProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const holdingRef = useRef(false);
  const soundTickRef = useRef(0);

  const selected = PICKAXE_BY_ID[selectedId] ?? PICKAXES[0];
  const equipped = PICKAXE_BY_ID[save.equippedPickaxeId] ?? PICKAXES[0];
  const isCrafted = save.craftedPickaxes.includes(selected.id);
  const isEquipped = save.equippedPickaxeId === selected.id;
  const costs = computePickaxeCost(selected, save);
  const canAfford =
    !isCrafted &&
    !selected.isDiamondReward &&
    costs.every((entry) => save.bars[entry.ore] >= entry.amount);
  const skinIndex = save.pickaxeSkins[selected.id] ?? 0;
  const currentSprite = selected.skinSprites[skinIndex] ?? selected.skinSprites[0];
  const hasBlacksmithDiscount = hasTalent(save, 'efficientBlacksmith');

  const stopHold = useCallback(() => {
    holdingRef.current = false;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHoldProgress(0);
  }, []);

  useEffect(() => {
    stopHold();
  }, [selectedId, stopHold]);

  useEffect(() => {
    return () => {
      stopHold();
    };
  }, [stopHold]);

  const startHold = () => {
    if (!canAfford || holdingRef.current) {
      return;
    }
    holdingRef.current = true;
    const startedAt = performance.now();
    soundTickRef.current = startedAt;
    onStartCraftSound();

    const tick = (now: number) => {
      if (!holdingRef.current) {
        return;
      }
      const elapsed = now - startedAt;
      if (now - soundTickRef.current >= 460) {
        soundTickRef.current = now;
        onStartCraftSound();
      }
      const ratio = Math.min(1, elapsed / CRAFT_HOLD_MS);
      setHoldProgress(ratio);
      if (ratio >= 1) {
        stopHold();
        onCraftPickaxe(selected.id);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const mineTimeDelta = formatDelta(selected.mineTime - equipped.mineTime, true, ' с');
  const powerDelta = formatDelta(selected.minePower - equipped.minePower, false);
  const doubleDelta = formatDelta(selected.doubleChance - equipped.doubleChance, false, '%');
  const areaDelta = formatDelta(selected.miningAreaSize - equipped.miningAreaSize, false, '×');

  return (
    <div className={styles.tabScrollArea}>
      <div className={styles.sectionInner}>
        <section className={styles.panelCard}>
          <div className={styles.panelHeaderRow}>
            <div>
              <h2 className={styles.panelTitle}>Наковальня ({save.craftedPickaxes.length} / {PICKAXES.length})</h2>
              <p className={styles.panelSubtext}>
                Куйте новые кирки из слитков и меняйте скины. Удерживайте кнопку ковки для создания.
              </p>
            </div>
            {hasBlacksmithDiscount && (
              <span className={styles.menuStatPill} style={{ borderColor: 'rgba(74, 222, 128, 0.5)', color: '#86efac' }}>
                Эффективный кузнец: −25% слитков
              </span>
            )}
          </div>

          <div className={styles.anvilPickaxeStrip}>
            {PICKAXES.map((pickaxe) => {
              const owned = save.craftedPickaxes.includes(pickaxe.id);
              const active = selected.id === pickaxe.id;
              const isCurEquipped = save.equippedPickaxeId === pickaxe.id;
              const pSkinIdx = save.pickaxeSkins[pickaxe.id] ?? 0;
              const sprite = pickaxe.skinSprites[pSkinIdx] ?? pickaxe.skinSprites[0];
              return (
                <button
                  key={pickaxe.id}
                  type="button"
                  className={[
                    styles.pickaxeSlotBtn,
                    active ? styles.pickaxeSlotBtnActive : '',
                    isCurEquipped ? styles.pickaxeSlotEquipped : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setSelectedId(pickaxe.id)}
                >
                  <GameSprite
                    spriteKey={sprite}
                    size={42}
                    alt={pickaxe.ruName}
                    className={owned ? undefined : styles.artifactSilhouette}
                  />
                  <span>#{pickaxe.id}</span>
                  <span style={{ fontSize: '0.64rem', color: isCurEquipped ? '#4ade80' : owned ? '#94a3b8' : '#64748b' }}>
                    {isCurEquipped ? 'В руках' : owned ? 'Готово' : 'Ковка'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className={styles.anvilMainGrid}>
          <div className={styles.anvilShowcase}>
            <GameSprite
              spriteKey={currentSprite}
              size={104}
              alt={selected.ruName}
              className={isCrafted ? undefined : styles.artifactSilhouette}
            />
            <h3 className={styles.panelTitle}>{selected.ruName}</h3>
            <span className={styles.menuStatPill}>
              {isEquipped ? 'Экипировано' : isCrafted ? 'В коллекции' : 'Не выковано'}
            </span>
            {isCrafted && selected.skinSprites.length > 1 && (
              <div className={styles.skinRow}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  style={{ padding: '0.32rem 0.65rem' }}
                  onClick={() => onCyclePickaxeSkin(selected.id, -1)}
                >
                  ←
                </button>
                <span>
                  Скин {skinIndex + 1} / {selected.skinSprites.length}
                </span>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  style={{ padding: '0.32rem 0.65rem' }}
                  onClick={() => onCyclePickaxeSkin(selected.id, 1)}
                >
                  →
                </button>
              </div>
            )}
          </div>

          <div className={styles.panelCard}>
            <h3 className={styles.panelTitle}>Характеристики (сравнение с текущей киркой)</h3>

            <div className={styles.statsCompareGrid}>
              <div className={styles.statCompareBox}>
                <span className={styles.statCompareLabel}>Время удара</span>
                <span className={styles.statCompareValue}>{selected.mineTime.toFixed(3)} с</span>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: mineTimeDelta.color }}>
                  {mineTimeDelta.text}
                </span>
              </div>
              <div className={styles.statCompareBox}>
                <span className={styles.statCompareLabel}>Сила добычи</span>
                <span className={styles.statCompareValue}>{selected.minePower.toFixed(1)}</span>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: powerDelta.color }}>
                  {powerDelta.text}
                </span>
              </div>
              <div className={styles.statCompareBox}>
                <span className={styles.statCompareLabel}>Шанс 2X силы</span>
                <span className={styles.statCompareValue}>{selected.doubleChance.toFixed(1)}%</span>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: doubleDelta.color }}>
                  {doubleDelta.text}
                </span>
              </div>
              <div className={styles.statCompareBox}>
                <span className={styles.statCompareLabel}>Размер области</span>
                <span className={styles.statCompareValue}>×{selected.miningAreaSize.toFixed(2)}</span>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: areaDelta.color }}>
                  {areaDelta.text}
                </span>
              </div>
            </div>

            {isCrafted ? (
              <button
                type="button"
                className={styles.primaryActionBtn}
                disabled={isEquipped}
                onClick={() => onEquipPickaxe(selected.id)}
              >
                {isEquipped ? 'Кирка экипирована' : 'Экипировать кирку'}
              </button>
            ) : selected.isDiamondReward ? (
              <div className={styles.skillCostRow}>
                <span style={{ color: '#bae6fd' }}>
                  Откройте финальное улучшение в Древе навыков и разбейте Большой Камень.
                </span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  {costs.map((entry) => {
                    const ore = ORE_BY_KIND[entry.ore];
                    const owned = save.bars[entry.ore];
                    const enough = owned >= entry.amount;
                    return (
                      <div key={entry.ore} className={styles.skillCostRow}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                          <GameSprite spriteKey={ore.barSprite} size={22} alt={ore.ruName} />
                          <span>{ore.ruName} (слитки)</span>
                        </span>
                        <span className={enough ? styles.costOk : styles.costShort}>
                          {formatGameNumber(owned)} / {formatGameNumber(entry.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  className={styles.craftHoldBtn}
                  disabled={!canAfford}
                  onPointerDown={startHold}
                  onPointerUp={stopHold}
                  onPointerLeave={stopHold}
                  onPointerCancel={stopHold}
                  onKeyDown={(event) => {
                    if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
                      event.preventDefault();
                      startHold();
                    }
                  }}
                  onKeyUp={(event) => {
                    if (event.key === ' ' || event.key === 'Enter') {
                      event.preventDefault();
                      stopHold();
                    }
                  }}
                >
                  <span
                    className={styles.craftHoldFill}
                    style={{ width: `${Math.round(holdProgress * 100)}%` }}
                  />
                  <span className={styles.craftHoldLabel}>
                    {holdProgress > 0
                      ? `Ковка... ${Math.round(holdProgress * 100)}%`
                      : canAfford
                        ? 'Удерживайте, чтобы выковать кирку'
                        : 'Недостаточно слитков'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
