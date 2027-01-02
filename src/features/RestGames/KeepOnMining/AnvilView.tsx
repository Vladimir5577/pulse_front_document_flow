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

function resolveValidSkinIndex(rawSkinIndex: number | undefined, skinCount: number): number {
  if (skinCount <= 0 || typeof rawSkinIndex !== 'number' || !Number.isFinite(rawSkinIndex)) {
    return 0;
  }
  const truncatedIndex = Math.trunc(rawSkinIndex);
  return Math.max(0, Math.min(skinCount - 1, truncatedIndex));
}

function formatDelta(delta: number, lowerIsBetter: boolean, suffix = ''): {
  text: string;
  color: string;
} {
  if (Math.abs(delta) < 0.0005) {
    return { text: 'без изменений', color: 'var(--muted)' };
  }
  const isBetter = lowerIsBetter ? delta < 0 : delta > 0;
  const sign = delta > 0 ? '+' : '';
  return {
    text: `${sign}${delta.toFixed(lowerIsBetter ? 3 : 2)}${suffix}`,
    color: isBetter ? 'var(--success)' : 'var(--danger-soft-foreground)',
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
  const rafRef = useRef<number | null>(null);
  const holdingRef = useRef(false);
  const soundTickRef = useRef(0);
  const craftFillRef = useRef<HTMLSpanElement | null>(null);
  const craftLabelRef = useRef<HTMLSpanElement | null>(null);

  const selectedPickaxe = PICKAXE_BY_ID[selectedId] ?? PICKAXES[0];
  const equippedPickaxe = PICKAXE_BY_ID[save.equippedPickaxeId] ?? PICKAXES[0];
  const isCrafted = save.craftedPickaxes.includes(selectedPickaxe.id);
  const isEquipped = save.equippedPickaxeId === selectedPickaxe.id;
  const costs = computePickaxeCost(selectedPickaxe, save);
  const canAfford =
    !isCrafted &&
    !selectedPickaxe.isDiamondReward &&
    costs.every((entry) => save.bars[entry.ore] >= entry.amount);
  const canAffordRef = useRef(canAfford);

  const skinIndex = resolveValidSkinIndex(
    save.pickaxeSkins[selectedPickaxe.id],
    selectedPickaxe.skinSprites.length,
  );
  const currentSprite = selectedPickaxe.skinSprites[skinIndex] ?? selectedPickaxe.skinSprites[0];
  const hasBlacksmithDiscount = hasTalent(save, 'efficientBlacksmith');

  const stopCraftHold = useCallback(() => {
    holdingRef.current = false;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (craftFillRef.current) {
      craftFillRef.current.style.width = '0%';
    }
    if (craftLabelRef.current) {
      craftLabelRef.current.textContent = canAffordRef.current
        ? 'Удерживайте, чтобы выковать кирку'
        : 'Недостаточно слитков';
    }
  }, []);

  useEffect(() => {
    canAffordRef.current = canAfford;
    if (!canAfford && holdingRef.current) {
      stopCraftHold();
    } else if (!holdingRef.current && craftLabelRef.current) {
      craftLabelRef.current.textContent = canAfford
        ? 'Удерживайте, чтобы выковать кирку'
        : 'Недостаточно слитков';
    }
  }, [canAfford, stopCraftHold]);

  useEffect(() => {
    stopCraftHold();
  }, [selectedId, stopCraftHold]);

  useEffect(() => {
    return () => {
      stopCraftHold();
    };
  }, [stopCraftHold]);

  const startCraftHold = () => {
    if (!canAfford || holdingRef.current) {
      return;
    }
    holdingRef.current = true;
    const startedAt = performance.now();
    soundTickRef.current = startedAt;
    onStartCraftSound();

    const advanceCraftHold = (now: number) => {
      if (!holdingRef.current) {
        return;
      }
      const elapsed = now - startedAt;
      if (now - soundTickRef.current >= 460) {
        soundTickRef.current = now;
        onStartCraftSound();
      }
      const ratio = Math.min(1, elapsed / CRAFT_HOLD_MS);
      const percent = Math.round(ratio * 100);
      if (craftFillRef.current) {
        craftFillRef.current.style.width = `${percent}%`;
      }
      if (craftLabelRef.current) {
        craftLabelRef.current.textContent = `Ковка... ${percent}%`;
      }
      if (ratio >= 1) {
        stopCraftHold();
        onCraftPickaxe(selectedPickaxe.id);
        return;
      }
      rafRef.current = requestAnimationFrame(advanceCraftHold);
    };

    rafRef.current = requestAnimationFrame(advanceCraftHold);
  };

  const mineTimeDelta = formatDelta(selectedPickaxe.mineTime - equippedPickaxe.mineTime, true, ' с');
  const powerDelta = formatDelta(selectedPickaxe.minePower - equippedPickaxe.minePower, false);
  const doubleDelta = formatDelta(selectedPickaxe.doubleChance - equippedPickaxe.doubleChance, false, '%');
  const areaDelta = formatDelta(selectedPickaxe.miningAreaSize - equippedPickaxe.miningAreaSize, false, '×');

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
              <span className={styles.menuStatPill} style={{ borderColor: 'color-mix(in srgb, var(--success) 50%, transparent)', color: 'var(--success-soft-foreground)' }}>
                Эффективный кузнец: −25% слитков
              </span>
            )}
          </div>

          <div className={styles.anvilPickaxeStrip}>
            {PICKAXES.map((pickaxe) => {
              const owned = save.craftedPickaxes.includes(pickaxe.id);
              const active = selectedPickaxe.id === pickaxe.id;
              const isCurEquipped = save.equippedPickaxeId === pickaxe.id;
              const slotSkinIndex = resolveValidSkinIndex(
                save.pickaxeSkins[pickaxe.id],
                pickaxe.skinSprites.length,
              );
              const sprite = pickaxe.skinSprites[slotSkinIndex] ?? pickaxe.skinSprites[0];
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
                  <span style={{ fontSize: 'calc(var(--text-xs) * 5 / 6)', color: isCurEquipped ? 'var(--success)' : owned ? 'var(--muted)' : 'var(--muted)' }}>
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
              alt={selectedPickaxe.ruName}
              className={isCrafted ? undefined : styles.artifactSilhouette}
            />
            <h3 className={styles.panelTitle}>{selectedPickaxe.ruName}</h3>
            <span className={styles.menuStatPill}>
              {isEquipped ? 'Экипировано' : isCrafted ? 'В коллекции' : 'Не выковано'}
            </span>
            {isCrafted && selectedPickaxe.skinSprites.length > 1 && (
              <div className={styles.skinRow}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  style={{ padding: '0.32rem 0.65rem' }}
                  onClick={() => onCyclePickaxeSkin(selectedPickaxe.id, -1)}
                >
                  ←
                </button>
                <span>
                  Скин {skinIndex + 1} / {selectedPickaxe.skinSprites.length}
                </span>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  style={{ padding: '0.32rem 0.65rem' }}
                  onClick={() => onCyclePickaxeSkin(selectedPickaxe.id, 1)}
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
                <span className={styles.statCompareValue}>{selectedPickaxe.mineTime.toFixed(3)} с</span>
                <span style={{ fontSize: 'var(--text-xs)', fontWeight: 'var(--font-weight-bold)', color: mineTimeDelta.color }}>
                  {mineTimeDelta.text}
                </span>
              </div>
              <div className={styles.statCompareBox}>
                <span className={styles.statCompareLabel}>Сила добычи</span>
                <span className={styles.statCompareValue}>{selectedPickaxe.minePower.toFixed(1)}</span>
                <span style={{ fontSize: 'var(--text-xs)', fontWeight: 'var(--font-weight-bold)', color: powerDelta.color }}>
                  {powerDelta.text}
                </span>
              </div>
              <div className={styles.statCompareBox}>
                <span className={styles.statCompareLabel}>Шанс 2X силы</span>
                <span className={styles.statCompareValue}>{selectedPickaxe.doubleChance.toFixed(1)}%</span>
                <span style={{ fontSize: 'var(--text-xs)', fontWeight: 'var(--font-weight-bold)', color: doubleDelta.color }}>
                  {doubleDelta.text}
                </span>
              </div>
              <div className={styles.statCompareBox}>
                <span className={styles.statCompareLabel}>Размер области</span>
                <span className={styles.statCompareValue}>×{selectedPickaxe.miningAreaSize.toFixed(2)}</span>
                <span style={{ fontSize: 'var(--text-xs)', fontWeight: 'var(--font-weight-bold)', color: areaDelta.color }}>
                  {areaDelta.text}
                </span>
              </div>
            </div>

            {isCrafted ? (
              <button
                type="button"
                className={styles.primaryActionBtn}
                disabled={isEquipped}
                onClick={() => onEquipPickaxe(selectedPickaxe.id)}
              >
                {isEquipped ? 'Кирка экипирована' : 'Экипировать кирку'}
              </button>
            ) : selectedPickaxe.isDiamondReward ? (
              <div className={styles.skillCostRow}>
                <span style={{ color: 'var(--ag-accent)' }}>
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
                  onPointerDown={startCraftHold}
                  onPointerUp={stopCraftHold}
                  onPointerLeave={stopCraftHold}
                  onPointerCancel={stopCraftHold}
                  onKeyDown={(event) => {
                    if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
                      event.preventDefault();
                      startCraftHold();
                    }
                  }}
                  onKeyUp={(event) => {
                    if (event.key === ' ' || event.key === 'Enter') {
                      event.preventDefault();
                      stopCraftHold();
                    }
                  }}
                >
                  <span
                    ref={craftFillRef}
                    className={styles.craftHoldFill}
                    style={{ width: '0%' }}
                  />
                  <span ref={craftLabelRef} className={styles.craftHoldLabel}>
                    {canAfford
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
