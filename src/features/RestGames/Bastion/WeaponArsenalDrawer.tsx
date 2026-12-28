'use client';

import { useMemo, useState } from 'react';
import { Button } from '@heroui/react';
import {
  ArrowRightArrowLeft,
  Clock,
  Flame,
  Heart,
  Magnet,
  Minus,
  Plus,
  Sparkles,
  Target,
} from '@gravity-ui/icons';
import styles from './BastionGame.module.css';
import type { WeaponClass, WeaponId, WeaponSpec } from './types';
import {
  getWeaponSpec,
  WEAPON_CLASS_LABELS,
  WEAPON_CLASS_ORDER,
  WEAPONS,
} from './weapons';

export interface WeaponTurretOption {
  id: string;
  label: string;
  isAuxiliary?: boolean;
}

export interface WeaponArsenalDrawerProps {
  unlockedWeapons: readonly WeaponId[];
  selectedWeaponId: WeaponId;
  cooldowns: Partial<Record<WeaponId, number>>;
  relicWeaponId?: WeaponId | null;
  angleDeg: number;
  minAngleDeg?: number;
  maxAngleDeg?: number;
  power: number;
  fuseSec: number;
  turrets?: readonly WeaponTurretOption[];
  selectedTurretId?: string;
  hasTargetPoint?: boolean;
  canFire: boolean;
  isFiring?: boolean;
  disabledReason?: string | null;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onChangeAngle: (angleDeg: number) => void;
  onChangePower: (power: number) => void;
  onChangeFuseSec: (fuseSec: number) => void;
  onSwitchTurret?: (turretId: string) => void;
  onFire: () => void;
}

type WeaponTabFilter = 'all' | WeaponClass;

const FUSE_SECONDS_OPTIONS = [1, 2, 3, 4, 5] as const;

function clampNumber(value: number, minValue: number, maxValue: number): number {
  return Math.max(minValue, Math.min(maxValue, value));
}

function getWeaponSpecialTags(
  weapon: WeaponSpec,
  isRelicOnly: boolean,
): Array<{ key: string; label: string; kind: 'target' | 'fuse' | 'metal' | 'heal' | 'relic' }> {
  const tags: Array<{
    key: string;
    label: string;
    kind: 'target' | 'fuse' | 'metal' | 'heal' | 'relic';
  }> = [];

  if (isRelicOnly) {
    tags.push({ key: 'relic', label: 'Реликвия', kind: 'relic' });
  }
  if (weapon.requiresTargetPoint) {
    tags.push({ key: 'target', label: 'Цель кликом', kind: 'target' });
  }
  if (weapon.supportsFuseSelection) {
    tags.push({ key: 'fuse', label: 'Фитиль', kind: 'fuse' });
  }
  if (weapon.isMetallic) {
    tags.push({ key: 'metal', label: 'Металл', kind: 'metal' });
  }
  if (weapon.element === 'heal') {
    tags.push({ key: 'heal', label: 'Лечение', kind: 'heal' });
  }

  return tags;
}

export function WeaponArsenalDrawer({
  unlockedWeapons,
  selectedWeaponId,
  cooldowns,
  relicWeaponId,
  angleDeg,
  minAngleDeg = -25,
  maxAngleDeg = 205,
  power,
  fuseSec,
  turrets,
  selectedTurretId,
  hasTargetPoint,
  canFire,
  isFiring = false,
  disabledReason,
  onSelectWeapon,
  onChangeAngle,
  onChangePower,
  onChangeFuseSec,
  onSwitchTurret,
  onFire,
}: WeaponArsenalDrawerProps) {
  const [activeCategory, setActiveCategory] = useState<WeaponTabFilter>('all');

  const unlockedSet = useMemo(() => new Set<WeaponId>(unlockedWeapons), [unlockedWeapons]);

  const availableWeapons = useMemo(() => {
    const visibleSet = new Set<WeaponId>(unlockedWeapons);
    if (relicWeaponId) {
      visibleSet.add(relicWeaponId);
    }
    if (visibleSet.size === 0) {
      visibleSet.add('iron_cannonball');
    }
    return WEAPONS.filter((weapon) => visibleSet.has(weapon.id));
  }, [relicWeaponId, unlockedWeapons]);

  const classCounts = useMemo(() => {
    const counts: Record<WeaponClass, number> = {
      siege: 0,
      cluster: 0,
      breacher: 0,
      aerial: 0,
      trick: 0,
      tactical: 0,
    };
    for (const weapon of availableWeapons) {
      counts[weapon.weaponClass] += 1;
    }
    return counts;
  }, [availableWeapons]);

  const filteredWeapons = useMemo(() => {
    if (activeCategory === 'all') {
      return availableWeapons;
    }
    return availableWeapons.filter((weapon) => weapon.weaponClass === activeCategory);
  }, [activeCategory, availableWeapons]);

  const selectedWeapon = useMemo(
    () => getWeaponSpec(selectedWeaponId) ?? availableWeapons[0],
    [availableWeapons, selectedWeaponId],
  );

  const selectedCooldown = cooldowns[selectedWeapon.id] ?? 0;
  const isSelectedRelicOnly =
    relicWeaponId === selectedWeapon.id && !unlockedSet.has(selectedWeapon.id);
  const selectedTags = useMemo(
    () => getWeaponSpecialTags(selectedWeapon, isSelectedRelicOnly),
    [isSelectedRelicOnly, selectedWeapon],
  );

  const needsTargetSelection = selectedWeapon.requiresTargetPoint && hasTargetPoint === false;
  const isFireDisabled = !canFire || isFiring || selectedCooldown > 0 || needsTargetSelection;

  const fireHint =
    disabledReason ??
    (selectedCooldown > 0
      ? `Снаряд на откате: ${selectedCooldown} р.`
      : needsTargetSelection
        ? 'Кликните по арене, чтобы указать точку удара'
        : null);

  const currentTurretIndex = useMemo(() => {
    if (!turrets || turrets.length === 0) {
      return -1;
    }
    const foundIndex = turrets.findIndex((turret) => turret.id === selectedTurretId);
    return foundIndex >= 0 ? foundIndex : 0;
  }, [selectedTurretId, turrets]);

  const handleCycleTurret = () => {
    if (!turrets || turrets.length < 2 || !onSwitchTurret) {
      return;
    }
    const nextIndex = (currentTurretIndex + 1) % turrets.length;
    onSwitchTurret(turrets[nextIndex].id);
  };

  const handleAngleStep = (delta: number) => {
    onChangeAngle(clampNumber(Math.round(angleDeg + delta), minAngleDeg, maxAngleDeg));
  };

  const normalizedPower = clampNumber(Math.round(power), 10, 100);
  const normalizedAngle = clampNumber(Math.round(angleDeg), minAngleDeg, maxAngleDeg);

  return (
    <section className={styles.controlsDock} aria-label="Прицеливание и арсенал">
      <div className={styles.aimStrip}>
        <div className={styles.aimControlsCluster}>
          <div className={styles.aimSliderGroup}>
            <label className={styles.aimLabel} htmlFor="bastion-angle-input">
              Угол
            </label>
            <div className={styles.angleInputRow}>
              <Button
                className={styles.angleStepButton}
                size="sm"
                variant="secondary"
                aria-label="Уменьшить угол на 1 градус"
                onPress={() => handleAngleStep(-1)}
              >
                <Minus aria-hidden />
                -1°
              </Button>
              <input
                id="bastion-angle-input"
                type="number"
                className={styles.angleNumberInput}
                min={minAngleDeg}
                max={maxAngleDeg}
                step={1}
                value={normalizedAngle}
                onChange={(event) => {
                  const parsed = Number(event.target.value);
                  if (!Number.isNaN(parsed)) {
                    onChangeAngle(clampNumber(Math.round(parsed), minAngleDeg, maxAngleDeg));
                  }
                }}
              />
              <Button
                className={styles.angleStepButton}
                size="sm"
                variant="secondary"
                aria-label="Увеличить угол на 1 градус"
                onPress={() => handleAngleStep(1)}
              >
                <Plus aria-hidden />
                +1°
              </Button>
            </div>
          </div>

          <div className={styles.aimSliderGroup}>
            <label className={styles.aimLabel} htmlFor="bastion-power-range">
              Сила
            </label>
            <div className={styles.powerSliderWrap}>
              <input
                id="bastion-power-range"
                type="range"
                className={styles.powerRangeInput}
                min={10}
                max={100}
                step={1}
                value={normalizedPower}
                onChange={(event) => {
                  const parsed = Number(event.target.value);
                  if (!Number.isNaN(parsed)) {
                    onChangePower(clampNumber(Math.round(parsed), 10, 100));
                  }
                }}
              />
              <span className={styles.aimNumericValue}>{normalizedPower}%</span>
            </div>
          </div>

          {selectedWeapon.supportsFuseSelection && (
            <div className={styles.aimSliderGroup} role="group" aria-label="Задержка фитиля">
              <span className={styles.aimLabel}>Фитиль</span>
              <div className={styles.fuseSelectorGroup}>
                {FUSE_SECONDS_OPTIONS.map((seconds) => (
                  <Button
                    key={seconds}
                    className={styles.fuseOptionButton}
                    size="sm"
                    variant={fuseSec === seconds ? 'primary' : 'outline'}
                    aria-pressed={fuseSec === seconds}
                    onPress={() => onChangeFuseSec(seconds)}
                  >
                    {seconds} с
                  </Button>
                ))}
              </div>
            </div>
          )}

          {turrets && turrets.length > 1 && onSwitchTurret && currentTurretIndex >= 0 && (
            <Button
              className={styles.turretSwitchButton}
              size="sm"
              variant="outline"
              onPress={handleCycleTurret}
            >
              <ArrowRightArrowLeft aria-hidden />
              {turrets[currentTurretIndex].label} ({currentTurretIndex + 1}/{turrets.length})
            </Button>
          )}
        </div>

        <div className={styles.fireActionWrap}>
          <Button
            className={styles.fireButton}
            variant="primary"
            isDisabled={isFireDisabled}
            onPress={onFire}
          >
            <Flame aria-hidden />
            {isFiring ? 'Залп...' : 'ОГОНЬ!'}
          </Button>
          {fireHint && <span className={styles.fireHintText}>{fireHint}</span>}
        </div>
      </div>

      <div className={styles.selectedWeaponStrip}>
        <div className={styles.selectedWeaponMain}>
          <div className={styles.selectedWeaponHeader}>
            <span
              className={styles.weaponSwatch}
              style={{ backgroundColor: selectedWeapon.accentColor }}
              aria-hidden
            />
            <span className={styles.selectedWeaponTitle}>{selectedWeapon.name}</span>
            {selectedTags.map((tag) => (
              <span key={tag.key} className={styles.weaponTag} data-tag-kind={tag.kind}>
                {tag.kind === 'target' && <Target aria-hidden />}
                {tag.kind === 'fuse' && <Clock aria-hidden />}
                {tag.kind === 'metal' && <Magnet aria-hidden />}
                {tag.kind === 'heal' && <Heart aria-hidden />}
                {tag.kind === 'relic' && <Sparkles aria-hidden />}
                {tag.label}
              </span>
            ))}
          </div>
          <p className={styles.selectedWeaponDescription}>{selectedWeapon.description}</p>
        </div>

        <div className={styles.selectedWeaponStats}>
          <span className={styles.statPill}>
            {selectedWeapon.element === 'heal' ? 'Лечение стен' : 'Урон стенам'}:{' '}
            {selectedWeapon.blockDamage}
          </span>
          <span className={styles.statPill}>
            {selectedWeapon.element === 'heal' ? 'Королю' : 'По королю'}:{' '}
            {selectedWeapon.kingDamage}
          </span>
          <span className={styles.statPill}>Кратер: {selectedWeapon.craterRadius}</span>
          {selectedWeapon.projectileCount > 1 && (
            <span className={styles.statPill}>Залп: ×{selectedWeapon.projectileCount}</span>
          )}
          {selectedWeapon.cooldownRounds > 0 && (
            <span className={styles.statPill}>Откат: {selectedWeapon.cooldownRounds} р.</span>
          )}
        </div>
      </div>

      <div className={styles.weaponClassTabs} role="tablist" aria-label="Категории снарядов">
        <button
          type="button"
          role="tab"
          className={styles.categoryTabButton}
          data-active={activeCategory === 'all' ? 'true' : 'false'}
          aria-selected={activeCategory === 'all'}
          onClick={() => setActiveCategory('all')}
        >
          <span>Все</span>
          <span className={styles.tabCountBadge}>{availableWeapons.length}</span>
        </button>

        {WEAPON_CLASS_ORDER.map((weaponClass) => {
          const count = classCounts[weaponClass];
          const isActive = activeCategory === weaponClass;
          return (
            <button
              key={weaponClass}
              type="button"
              role="tab"
              className={styles.categoryTabButton}
              data-active={isActive ? 'true' : 'false'}
              aria-selected={isActive}
              disabled={count === 0}
              onClick={() => setActiveCategory(weaponClass)}
            >
              <span>{WEAPON_CLASS_LABELS[weaponClass]}</span>
              <span className={styles.tabCountBadge}>{count}</span>
            </button>
          );
        })}
      </div>

      <div className={styles.weaponBar} role="listbox" aria-label="Выбор снаряда">
        {filteredWeapons.map((weapon) => {
          const cooldownLeft = cooldowns[weapon.id] ?? 0;
          const isSelected = weapon.id === selectedWeapon.id;
          const isRelicOnly = relicWeaponId === weapon.id && !unlockedSet.has(weapon.id);
          const tags = getWeaponSpecialTags(weapon, isRelicOnly);

          return (
            <button
              key={weapon.id}
              type="button"
              role="option"
              aria-selected={isSelected}
              className={styles.weaponCard}
              data-selected={isSelected ? 'true' : 'false'}
              data-on-cooldown={cooldownLeft > 0 ? 'true' : 'false'}
              disabled={cooldownLeft > 0 && !isSelected}
              title={weapon.description}
              onClick={() => onSelectWeapon(weapon.id)}
            >
              <div className={styles.weaponCardTop}>
                <span className={styles.weaponNameGroup}>
                  <span
                    className={styles.weaponSwatch}
                    style={{ backgroundColor: weapon.accentColor }}
                    aria-hidden
                  />
                  <span className={styles.weaponShortName}>{weapon.shortName}</span>
                </span>

                {cooldownLeft > 0 && (
                  <span className={styles.cooldownBadge}>Откат: {cooldownLeft}</span>
                )}
              </div>

              <div className={styles.weaponTagRow}>
                {tags.length > 0 ? (
                  tags.map((tag) => (
                    <span key={tag.key} className={styles.weaponTag} data-tag-kind={tag.kind}>
                      {tag.label}
                    </span>
                  ))
                ) : (
                  <span className={styles.weaponTag}>
                    Урон {weapon.blockDamage} · R{weapon.craterRadius}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
