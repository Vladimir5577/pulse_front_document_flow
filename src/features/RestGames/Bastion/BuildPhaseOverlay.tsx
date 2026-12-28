'use client';

import { useMemo, useState } from 'react';
import { Button } from '@heroui/react';
import {
  ArrowUturnCcwLeft,
  Check,
  Clock,
  Diamond,
  Gift,
  Hammer,
  Wrench,
} from '@gravity-ui/icons';
import styles from './BastionGame.module.css';
import {
  ALLY_SUPPLY_DROP_GOLD_COST,
  FORTIFICATION_CATEGORY_LABELS,
  FORTIFICATION_CATEGORY_ORDER,
  FORTIFICATIONS,
  REPAIR_BLOCK_GOLD_COST,
} from './fortifications';
import type { FortificationCategory, FortificationId, FortificationSpec } from './types';

export type BuildToolMode = 'place' | 'repair' | 'ally_supply';

export interface BuildAllyOption {
  fortressId: number;
  name: string;
  kingHp: number;
  kingMaxHp: number;
  isAlive: boolean;
}

export interface BuildPhaseOverlayProps {
  isOpen: boolean;
  roundNumber: number;
  availableGold: number;
  unlockedFortifications: readonly FortificationId[];
  toolMode: BuildToolMode;
  selectedFortificationId: FortificationId | null;
  pendingPlacementsCount: number;
  allySupplyFortressId?: number | null;
  allyFortresses?: readonly BuildAllyOption[];
  isFourBastionsMode?: boolean;
  isCommitted?: boolean;
  countdownSeconds?: number | null;
  onSelectToolMode: (mode: BuildToolMode) => void;
  onSelectFortification: (fortificationId: FortificationId) => void;
  onToggleAllySupply?: (fortressId: number | null) => void;
  onUndoPlacement: () => void;
  onCommitBuild: () => void;
}

type FortificationTabFilter = 'all' | FortificationCategory;

interface FortificationBadge {
  key: string;
  label: string;
  kind: 'stat' | 'special';
}

function buildFortificationBadges(spec: FortificationSpec): FortificationBadge[] {
  const badges: FortificationBadge[] = [
    { key: 'hp', label: `Прочность ${spec.maxHp}`, kind: 'stat' },
  ];

  if (spec.blastResistance >= 0.3) {
    badges.push({
      key: 'blast',
      label: `Взрыв -${Math.round(spec.blastResistance * 100)}%`,
      kind: 'stat',
    });
  }
  if (spec.fireResistance >= 0.5) {
    badges.push({
      key: 'fire',
      label: `Огонь -${Math.round(spec.fireResistance * 100)}%`,
      kind: 'stat',
    });
  }
  if (spec.pierceResistance >= 0.35) {
    badges.push({
      key: 'pierce',
      label: `Пробой -${Math.round(spec.pierceResistance * 100)}%`,
      kind: 'stat',
    });
  }
  if (spec.acidResistance >= 0.5) {
    badges.push({
      key: 'acid',
      label: `Кислота -${Math.round(spec.acidResistance * 100)}%`,
      kind: 'stat',
    });
  }

  if (spec.isReflective) {
    badges.push({ key: 'reflective', label: 'Рикошет', kind: 'special' });
  }
  if (spec.isLoadBearing) {
    badges.push({ key: 'load_bearing', label: 'Опора', kind: 'special' });
  }
  if (spec.goldPerRound > 0) {
    badges.push({ key: 'gold', label: `+${spec.goldPerRound} з./р.`, kind: 'special' });
  }
  if (spec.interceptChargesPerRound > 0) {
    badges.push({ key: 'intercept', label: 'Перехват', kind: 'special' });
  }
  if (spec.windDeflectStrength > 0) {
    badges.push({ key: 'wind_deflect', label: 'Отклонение', kind: 'special' });
  }
  if (spec.revealsFogRadiusPx > 0) {
    badges.push({ key: 'fog', label: 'Анти-туман', kind: 'special' });
  }
  if (spec.cooldownReductionRounds > 0) {
    badges.push({ key: 'cd', label: `-${spec.cooldownReductionRounds} откат`, kind: 'special' });
  }
  if (spec.shieldChargesPerCycle > 0) {
    badges.push({ key: 'shield', label: 'Рунный щит', kind: 'special' });
  }
  if (spec.addsTurretSlot) {
    badges.push({ key: 'turret', label: '+1 Орудие', kind: 'special' });
  }
  if (spec.repairAmountPerRound > 0) {
    badges.push({ key: 'repair', label: 'Авторемонт', kind: 'special' });
  }
  if (spec.ignitesFriendlyProjectiles) {
    badges.push({ key: 'ignite', label: 'Поджиг залпов', kind: 'special' });
  }
  if (spec.isDecoyKing) {
    badges.push({ key: 'decoy', label: 'Ложный трон', kind: 'special' });
  }
  if (spec.ejectsSurfaceHazards) {
    badges.push({ key: 'eject', label: 'Сброс мин', kind: 'special' });
  }

  return badges;
}

export function BuildPhaseOverlay({
  isOpen,
  roundNumber,
  availableGold,
  unlockedFortifications,
  toolMode,
  selectedFortificationId,
  pendingPlacementsCount,
  allySupplyFortressId,
  allyFortresses,
  isFourBastionsMode = false,
  isCommitted = false,
  countdownSeconds,
  onSelectToolMode,
  onSelectFortification,
  onToggleAllySupply,
  onUndoPlacement,
  onCommitBuild,
}: BuildPhaseOverlayProps) {
  const [activeCategory, setActiveCategory] = useState<FortificationTabFilter>('all');

  const availableFortifications = useMemo(() => {
    const unlockedSet = new Set<FortificationId>(unlockedFortifications);
    if (unlockedSet.size === 0) {
      unlockedSet.add('wood_wall');
    }
    return FORTIFICATIONS.filter((spec) => unlockedSet.has(spec.id));
  }, [unlockedFortifications]);

  const categoryCounts = useMemo(() => {
    const counts: Record<FortificationCategory, number> = {
      structure: 0,
      armor: 0,
      defense: 0,
      economy: 0,
      tactical: 0,
    };
    for (const spec of availableFortifications) {
      counts[spec.category] += 1;
    }
    return counts;
  }, [availableFortifications]);

  const filteredFortifications = useMemo(() => {
    if (activeCategory === 'all') {
      return availableFortifications;
    }
    return availableFortifications.filter((spec) => spec.category === activeCategory);
  }, [activeCategory, availableFortifications]);

  if (!isOpen) {
    return null;
  }

  const showAllySupplyMode = isFourBastionsMode || (allyFortresses && allyFortresses.length > 0);
  const livingAllies = (allyFortresses ?? []).filter((ally) => ally.isAlive);
  const hasQueuedAllySupply = allySupplyFortressId !== null && allySupplyFortressId !== undefined;
  const canAffordRepair = availableGold >= REPAIR_BLOCK_GOLD_COST;
  const canAffordAllySupply =
    (livingAllies.length > 0 && availableGold >= ALLY_SUPPLY_DROP_GOLD_COST) || hasQueuedAllySupply;

  return (
    <section className={styles.buildOverlay} aria-label="Фаза строительства и ремонта">
      <div className={styles.buildPanel}>
        <div className={styles.buildHeader}>
          <div className={styles.buildTitleGroup}>
            <h3 className={styles.buildTitle}>
              <Hammer aria-hidden />
              Фаза строительства · Раунд {roundNumber}
            </h3>
            <p className={styles.buildInstruction}>
              Кликните по подсвеченной клетке вашего замка для постройки или ремонта
            </p>
          </div>

          <div className={styles.buildStatusBadges}>
            <span className={styles.goldBadge}>
              <Diamond className={styles.goldIcon} aria-hidden />
              Инженерное золото: {Math.round(availableGold)} з.
            </span>

            {countdownSeconds !== null && countdownSeconds !== undefined && (
              <span className={styles.buildTimerBadge}>
                <Clock aria-hidden />
                Осталось: {Math.max(0, Math.ceil(countdownSeconds))} с
              </span>
            )}
          </div>
        </div>

        <div className={styles.buildToolbar}>
          <div className={styles.buildModeToggle} role="group" aria-label="Режим инженера">
            <Button
              className={styles.buildModeButton}
              size="sm"
              variant={toolMode === 'place' ? 'primary' : 'outline'}
              aria-pressed={toolMode === 'place'}
              isDisabled={isCommitted}
              onPress={() => onSelectToolMode('place')}
            >
              <Hammer aria-hidden />
              Строить
            </Button>

            <Button
              className={styles.buildModeButton}
              size="sm"
              variant={toolMode === 'repair' ? 'primary' : 'outline'}
              aria-pressed={toolMode === 'repair'}
              isDisabled={isCommitted || (!canAffordRepair && toolMode !== 'repair')}
              onPress={() => onSelectToolMode('repair')}
            >
              <Wrench aria-hidden />
              Ремонт ({REPAIR_BLOCK_GOLD_COST} з.)
            </Button>

            {showAllySupplyMode && (
              <Button
                className={styles.buildModeButton}
                size="sm"
                variant={toolMode === 'ally_supply' || hasQueuedAllySupply ? 'primary' : 'outline'}
                aria-pressed={toolMode === 'ally_supply' || hasQueuedAllySupply}
                isDisabled={isCommitted || !canAffordAllySupply}
                onPress={() => onSelectToolMode('ally_supply')}
              >
                <Gift aria-hidden />
                Сброс снабжения союзнику ({ALLY_SUPPLY_DROP_GOLD_COST} з.)
              </Button>
            )}
          </div>

          <div className={styles.buildFooterActions}>
            <span className={styles.pendingCountPill}>
              В очереди: {pendingPlacementsCount}
              {hasQueuedAllySupply ? ' + снабжение' : ''}
            </span>

            <Button
              className={styles.buildModeButton}
              size="sm"
              variant="secondary"
              isDisabled={isCommitted || pendingPlacementsCount === 0}
              onPress={onUndoPlacement}
            >
              <ArrowUturnCcwLeft aria-hidden />
              Отменить шаг
            </Button>

            <Button
              className={styles.buildModeButton}
              size="sm"
              variant="primary"
              isDisabled={isCommitted}
              onPress={onCommitBuild}
            >
              <Check aria-hidden />
              {isCommitted ? 'Ожидание остальных...' : 'Завершить стройку'}
            </Button>
          </div>
        </div>

        {toolMode === 'place' && (
          <>
            <div
              className={styles.weaponClassTabs}
              role="tablist"
              aria-label="Категории укреплений"
            >
              <button
                type="button"
                role="tab"
                className={styles.categoryTabButton}
                data-active={activeCategory === 'all' ? 'true' : 'false'}
                aria-selected={activeCategory === 'all'}
                onClick={() => setActiveCategory('all')}
              >
                <span>Все</span>
                <span className={styles.tabCountBadge}>{availableFortifications.length}</span>
              </button>

              {FORTIFICATION_CATEGORY_ORDER.map((category) => {
                const count = categoryCounts[category];
                const isActive = activeCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    className={styles.categoryTabButton}
                    data-active={isActive ? 'true' : 'false'}
                    aria-selected={isActive}
                    disabled={count === 0}
                    onClick={() => setActiveCategory(category)}
                  >
                    <span>{FORTIFICATION_CATEGORY_LABELS[category]}</span>
                    <span className={styles.tabCountBadge}>{count}</span>
                  </button>
                );
              })}
            </div>

            <div className={styles.buildPalette} role="listbox" aria-label="Выбор укрепления">
              {filteredFortifications.map((spec) => {
                const isSelected = selectedFortificationId === spec.id;
                const isAffordable = availableGold >= spec.goldCost;
                const badges = buildFortificationBadges(spec);

                return (
                  <button
                    key={spec.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={styles.fortificationCard}
                    data-selected={isSelected ? 'true' : 'false'}
                    data-affordable={isAffordable ? 'true' : 'false'}
                    disabled={isCommitted}
                    onClick={() => onSelectFortification(spec.id)}
                  >
                    <div className={styles.fortificationTop}>
                      <span className={styles.fortificationIdentity}>
                        <span
                          className={styles.fortificationSwatch}
                          style={{
                            backgroundColor: spec.fillColor,
                            borderColor: spec.trimColor,
                          }}
                          aria-hidden
                        />
                        <span className={styles.fortificationName}>{spec.name}</span>
                      </span>

                      <span
                        className={styles.fortificationCost}
                        data-affordable={isAffordable ? 'true' : 'false'}
                      >
                        {spec.goldCost} з.
                      </span>
                    </div>

                    <p className={styles.fortificationDescription}>{spec.description}</p>

                    <div className={styles.fortificationBadges}>
                      {badges.map((badge) => (
                        <span
                          key={badge.key}
                          className={styles.fortificationBadge}
                          data-badge-kind={badge.kind}
                        >
                          {badge.label}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {toolMode === 'repair' && (
          <div className={styles.buildModeInfoBox}>
            <span>
              Режим ремонта активен: кликните по повреждённому блоку вашего замка, чтобы восстановить
              его прочность за {REPAIR_BLOCK_GOLD_COST} з.
            </span>
            {!canAffordRepair && (
              <span className={styles.fireHintText}>Недостаточно золота для ремонта</span>
            )}
          </div>
        )}

        {toolMode === 'ally_supply' && showAllySupplyMode && (
          <div className={styles.allySupplyList}>
            {livingAllies.length > 0 ? (
              livingAllies.map((ally) => {
                const isSelectedAlly = allySupplyFortressId === ally.fortressId;
                return (
                  <div
                    key={ally.fortressId}
                    className={styles.allySupplyCard}
                    data-selected={isSelectedAlly ? 'true' : 'false'}
                  >
                    <div className={styles.allySupplyMeta}>
                      <span className={styles.allySupplyName}>{ally.name}</span>
                      <span className={styles.allySupplyHp}>
                        Король: {Math.max(0, Math.round(ally.kingHp))}/{Math.round(ally.kingMaxHp)}
                      </span>
                    </div>

                    {onToggleAllySupply && (
                      <Button
                        className={styles.buildModeButton}
                        size="sm"
                        variant={isSelectedAlly ? 'secondary' : 'primary'}
                        isDisabled={
                          isCommitted ||
                          (!isSelectedAlly && availableGold < ALLY_SUPPLY_DROP_GOLD_COST)
                        }
                        onPress={() =>
                          onToggleAllySupply(isSelectedAlly ? null : ally.fortressId)
                        }
                      >
                        {isSelectedAlly
                          ? 'Отменить сброс'
                          : `Отправить (${ALLY_SUPPLY_DROP_GOLD_COST} з.)`}
                      </Button>
                    )}
                  </div>
                );
              })
            ) : (
              <div className={styles.buildModeInfoBox}>
                <span>
                  Союзный бастион уже пал — отправка обоза снабжения недоступна.
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
