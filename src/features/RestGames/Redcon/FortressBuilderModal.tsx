'use client';

import { useMemo, useState } from 'react';
import {
  DEFENSE_TURRET_CATALOG,
  DEFENSE_TURRET_IDS,
  PERK_CATALOG,
  PERK_IDS,
  UTILITY_CATALOG,
  UTILITY_IDS,
  WEAPON_CATALOG,
  WEAPON_IDS,
} from './catalog';
import { createDefaultLoadout, FORTRESS_LAYOUTS, FORTRESS_ORDER } from './fortresses';
import styles from './RedconGame.module.css';
import type {
  DefenseTurretId,
  EquipmentTier,
  FortressId,
  FortressLoadout,
  PerkId,
  PlayerProfile,
  RoomSlotDefinition,
  UtilityId,
  WeaponId,
} from './types';

export interface FortressBuilderModalProps {
  profile: PlayerProfile;
  currentMissionNumber: number;
  onApplyProfile: (nextProfile: PlayerProfile) => void;
  onClose: () => void;
  onPlayClickSound: () => void;
}

const MAX_ACTIVE_PERKS = 3;

function calculateWeaponTradeInRefund(weaponId: WeaponId, tier: EquipmentTier): number {
  const weaponDef = WEAPON_CATALOG[weaponId];
  let cumulativeInvestedCredits = weaponDef.baseCost;
  if (tier >= 2) {
    cumulativeInvestedCredits += weaponDef.tiers[2].upgradeCost;
  }
  if (tier >= 3) {
    cumulativeInvestedCredits += weaponDef.tiers[3].upgradeCost;
  }
  return Math.floor(cumulativeInvestedCredits * 0.5);
}

function calculateUtilityTradeInRefund(utilityId: UtilityId, tier: EquipmentTier): number {
  const utilityDef = UTILITY_CATALOG[utilityId];
  let cumulativeInvestedCredits = utilityDef.baseCost;
  if (tier >= 2) {
    cumulativeInvestedCredits += utilityDef.tiers[2].upgradeCost;
  }
  if (tier >= 3) {
    cumulativeInvestedCredits += utilityDef.tiers[3].upgradeCost;
  }
  return Math.floor(cumulativeInvestedCredits * 0.5);
}

interface EconomySummary {
  powerProduced: number;
  powerConsumed: number;
  powerNet: number;
  ammoProduced: number;
  ammoConsumed: number;
  ammoNet: number;
  fortressMaxHp: number;
  crewCapacity: number;
}

function getLoadoutForFortress(profile: PlayerProfile, fortressId: FortressId): FortressLoadout {
  const existing = profile.loadoutsByFortress[fortressId];
  if (existing) {
    return {
      fortressId,
      weapons: existing.weapons.map((entry) => ({ ...entry })),
      utilities: existing.utilities.map((entry) => ({ ...entry })),
      defenses: existing.defenses.map((entry) => ({ ...entry })),
    };
  }
  return createDefaultLoadout(fortressId);
}

function computeLoadoutEconomy(loadout: FortressLoadout, activePerks: PerkId[]): EconomySummary {
  const layout = FORTRESS_LAYOUTS[loadout.fortressId];
  let powerProduced =
    layout.basePower + (activePerks.includes('powercells') ? PERK_CATALOG.powercells.bonusValue : 0);
  let powerConsumed = 0;
  let ammoProduced =
    layout.baseAmmo + (activePerks.includes('supply_lines') ? PERK_CATALOG.supply_lines.bonusValue : 0);
  let ammoConsumed = 0;

  for (const weaponEntry of loadout.weapons) {
    const tierStats = WEAPON_CATALOG[weaponEntry.weaponId].tiers[weaponEntry.tier];
    powerConsumed += tierStats.powerCost;
    ammoConsumed += tierStats.ammoCost;
  }

  for (const utilityEntry of loadout.utilities) {
    const tierStats = UTILITY_CATALOG[utilityEntry.utilityId].tiers[utilityEntry.tier];
    if (tierStats.powerDelta >= 0) {
      powerProduced += tierStats.powerDelta;
    } else {
      powerConsumed += Math.abs(tierStats.powerDelta);
    }
    if (tierStats.ammoDelta >= 0) {
      ammoProduced += tierStats.ammoDelta;
    } else {
      ammoConsumed += Math.abs(tierStats.ammoDelta);
    }
  }

  for (const defenseEntry of loadout.defenses) {
    const turretDef = DEFENSE_TURRET_CATALOG[defenseEntry.turretId];
    powerConsumed += turretDef.powerCost;
    ammoConsumed += turretDef.ammoCost;
  }

  const hpMultiplier = activePerks.includes('superconcrete')
    ? 1 + PERK_CATALOG.superconcrete.bonusValue
    : 1;

  return {
    powerProduced,
    powerConsumed,
    powerNet: powerProduced - powerConsumed,
    ammoProduced,
    ammoConsumed,
    ammoNet: ammoProduced - ammoConsumed,
    fortressMaxHp: Math.round(layout.baseHp * hpMultiplier),
    crewCapacity: layout.crewCapacity,
  };
}

function formatTierText(tier: EquipmentTier): string {
  switch (tier) {
    case 1:
      return 'Mk I';
    case 2:
      return 'Mk II';
    case 3:
      return 'Mk III';
  }
}

function sortSlotsForDisplay(slots: RoomSlotDefinition[]): RoomSlotDefinition[] {
  return [...slots].sort((first, second) => {
    if (first.row !== second.row) {
      return second.row - first.row;
    }
    return first.col - second.col;
  });
}

export function FortressBuilderModal({
  profile,
  currentMissionNumber,
  onApplyProfile,
  onClose,
  onPlayClickSound,
}: FortressBuilderModalProps) {
  const [draftProfile, setDraftProfile] = useState<PlayerProfile>(() => ({
    ...profile,
    unlockedFortresses: [...profile.unlockedFortresses],
    unlockedPerks: [...profile.unlockedPerks],
    activePerks: [...profile.activePerks],
    loadoutsByFortress: { ...profile.loadoutsByFortress },
  }));

  const activeLayout = FORTRESS_LAYOUTS[draftProfile.activeFortressId];
  const activeLoadout = useMemo(
    () => getLoadoutForFortress(draftProfile, draftProfile.activeFortressId),
    [draftProfile]
  );

  const orderedSlots = useMemo(() => sortSlotsForDisplay(activeLayout.slots), [activeLayout]);
  const [selectedSlotId, setSelectedSlotId] = useState<string>(() => orderedSlots[0]?.slotId ?? 'w1');
  const [activeTab, setActiveTab] = useState<'slots' | 'perks'>('slots');

  const resolvedSelectedSlot =
    orderedSlots.find((slot) => slot.slotId === selectedSlotId) ?? orderedSlots[0];

  const economy = useMemo(
    () => computeLoadoutEconomy(activeLoadout, draftProfile.activePerks),
    [activeLoadout, draftProfile.activePerks]
  );

  const maxUnlockedMission = Math.max(draftProfile.highestUnlockedMission, currentMissionNumber);

  const updateActiveLoadout = (
    updater: (currentLoadout: FortressLoadout) => FortressLoadout,
    creditDelta: number
  ): void => {
    setDraftProfile((previous) => {
      const requiredCredits = Math.max(0, creditDelta);
      if (previous.credits < requiredCredits) {
        return previous;
      }
      const currentLoadout = getLoadoutForFortress(previous, previous.activeFortressId);
      const nextLoadout = updater(currentLoadout);
      return {
        ...previous,
        credits: previous.credits - creditDelta,
        loadoutsByFortress: {
          ...previous.loadoutsByFortress,
          [previous.activeFortressId]: nextLoadout,
        },
      };
    });
  };

  const selectOrUnlockFortress = (fortressId: FortressId): void => {
    const layout = FORTRESS_LAYOUTS[fortressId];
    const isUnlocked = draftProfile.unlockedFortresses.includes(fortressId);

    if (isUnlocked) {
      onPlayClickSound();
      setDraftProfile((previous) => ({
        ...previous,
        activeFortressId: fortressId,
        loadoutsByFortress: {
          ...previous.loadoutsByFortress,
          [fortressId]: previous.loadoutsByFortress[fortressId] ?? createDefaultLoadout(fortressId),
        },
      }));
      const nextSlots = sortSlotsForDisplay(layout.slots);
      setSelectedSlotId(nextSlots[0]?.slotId ?? 'w1');
      return;
    }

    if (maxUnlockedMission < layout.unlockMission || draftProfile.credits < layout.unlockCost) {
      return;
    }

    onPlayClickSound();
    setDraftProfile((previous) => ({
      ...previous,
      credits: previous.credits - layout.unlockCost,
      unlockedFortresses: [...previous.unlockedFortresses, fortressId],
      activeFortressId: fortressId,
      loadoutsByFortress: {
        ...previous.loadoutsByFortress,
        [fortressId]: createDefaultLoadout(fortressId),
      },
    }));
    const nextSlots = sortSlotsForDisplay(layout.slots);
    setSelectedSlotId(nextSlots[0]?.slotId ?? 'w1');
  };

  const equipWeaponInSlot = (slotId: string, weaponId: WeaponId): void => {
    const currentWeapon = activeLoadout.weapons.find((entry) => entry.slotId === slotId);
    if (currentWeapon?.weaponId === weaponId) {
      return;
    }
    const targetDef = WEAPON_CATALOG[weaponId];
    const tradeInRefund = currentWeapon
      ? calculateWeaponTradeInRefund(currentWeapon.weaponId, currentWeapon.tier)
      : 0;
    const creditDelta = targetDef.baseCost - tradeInRefund;
    if (draftProfile.credits < Math.max(0, creditDelta)) {
      return;
    }
    onPlayClickSound();
    updateActiveLoadout((currentLoadout) => {
      const filteredWeapons = currentLoadout.weapons.filter((entry) => entry.slotId !== slotId);
      filteredWeapons.push({ slotId, weaponId, tier: 1 });
      return { ...currentLoadout, weapons: filteredWeapons };
    }, creditDelta);
  };

  const upgradeWeaponInSlot = (slotId: string): void => {
    const currentWeapon = activeLoadout.weapons.find((entry) => entry.slotId === slotId);
    if (!currentWeapon || currentWeapon.tier >= 3) {
      return;
    }
    const nextTier = (currentWeapon.tier + 1) as EquipmentTier;
    const upgradeCost = WEAPON_CATALOG[currentWeapon.weaponId].tiers[nextTier].upgradeCost;
    if (draftProfile.credits < upgradeCost) {
      return;
    }
    onPlayClickSound();
    updateActiveLoadout((currentLoadout) => ({
      ...currentLoadout,
      weapons: currentLoadout.weapons.map((entry) =>
        entry.slotId === slotId ? { ...entry, tier: nextTier } : entry
      ),
    }), upgradeCost);
  };

  const equipUtilityInSlot = (slotId: string, utilityId: UtilityId): void => {
    const currentUtility = activeLoadout.utilities.find((entry) => entry.slotId === slotId);
    if (currentUtility?.utilityId === utilityId) {
      return;
    }
    const targetDef = UTILITY_CATALOG[utilityId];
    const tradeInRefund = currentUtility
      ? calculateUtilityTradeInRefund(currentUtility.utilityId, currentUtility.tier)
      : 0;
    const creditDelta = targetDef.baseCost - tradeInRefund;
    if (draftProfile.credits < Math.max(0, creditDelta)) {
      return;
    }
    onPlayClickSound();
    updateActiveLoadout((currentLoadout) => {
      const filteredUtilities = currentLoadout.utilities.filter((entry) => entry.slotId !== slotId);
      filteredUtilities.push({ slotId, utilityId, tier: 1 });
      return { ...currentLoadout, utilities: filteredUtilities };
    }, creditDelta);
  };

  const upgradeUtilityInSlot = (slotId: string): void => {
    const currentUtility = activeLoadout.utilities.find((entry) => entry.slotId === slotId);
    if (!currentUtility || currentUtility.tier >= 3) {
      return;
    }
    const nextTier = (currentUtility.tier + 1) as EquipmentTier;
    const upgradeCost = UTILITY_CATALOG[currentUtility.utilityId].tiers[nextTier].upgradeCost;
    if (draftProfile.credits < upgradeCost) {
      return;
    }
    onPlayClickSound();
    updateActiveLoadout((currentLoadout) => ({
      ...currentLoadout,
      utilities: currentLoadout.utilities.map((entry) =>
        entry.slotId === slotId ? { ...entry, tier: nextTier } : entry
      ),
    }), upgradeCost);
  };

  const equipDefenseInSlot = (slotId: string, turretId: DefenseTurretId): void => {
    const currentDefense = activeLoadout.defenses.find((entry) => entry.slotId === slotId);
    if (currentDefense?.turretId === turretId) {
      return;
    }
    const targetDef = DEFENSE_TURRET_CATALOG[turretId];
    const tradeInRefund = currentDefense
      ? Math.floor(DEFENSE_TURRET_CATALOG[currentDefense.turretId].baseCost * 0.5)
      : 0;
    const creditDelta = targetDef.baseCost - tradeInRefund;
    if (draftProfile.credits < Math.max(0, creditDelta)) {
      return;
    }
    onPlayClickSound();
    updateActiveLoadout((currentLoadout) => {
      const filteredDefenses = currentLoadout.defenses.filter((entry) => entry.slotId !== slotId);
      filteredDefenses.push({ slotId, turretId });
      return { ...currentLoadout, defenses: filteredDefenses };
    }, creditDelta);
  };

  const toggleOrUnlockPerk = (perkId: PerkId): void => {
    const perkDef = PERK_CATALOG[perkId];
    const isUnlocked = draftProfile.unlockedPerks.includes(perkId);

    if (!isUnlocked) {
      if (draftProfile.credits < perkDef.cost) {
        return;
      }
      onPlayClickSound();
      setDraftProfile((previous) => {
        const nextActive =
          previous.activePerks.length < MAX_ACTIVE_PERKS
            ? [...previous.activePerks, perkId]
            : previous.activePerks;
        return {
          ...previous,
          credits: previous.credits - perkDef.cost,
          unlockedPerks: [...previous.unlockedPerks, perkId],
          activePerks: nextActive,
        };
      });
      return;
    }

    const isActive = draftProfile.activePerks.includes(perkId);
    if (!isActive && draftProfile.activePerks.length >= MAX_ACTIVE_PERKS) {
      return;
    }
    onPlayClickSound();
    setDraftProfile((previous) => ({
      ...previous,
      activePerks: isActive
        ? previous.activePerks.filter((id) => id !== perkId)
        : [...previous.activePerks, perkId],
    }));
  };

  const renderSlotSummary = (slot: RoomSlotDefinition): { title: string; subtitle: string } => {
    if (slot.kind === 'weapon') {
      const equipped = activeLoadout.weapons.find((entry) => entry.slotId === slot.slotId);
      if (!equipped) {
        return { title: 'Пустая площадка', subtitle: 'Орудие' };
      }
      const weaponDef = WEAPON_CATALOG[equipped.weaponId];
      return {
        title: weaponDef.shortName,
        subtitle: formatTierText(equipped.tier),
      };
    }
    if (slot.kind === 'utility') {
      const equipped = activeLoadout.utilities.find((entry) => entry.slotId === slot.slotId);
      if (!equipped) {
        return { title: 'Пустой отсек', subtitle: 'Система' };
      }
      const utilityDef = UTILITY_CATALOG[equipped.utilityId];
      return {
        title: utilityDef.shortName,
        subtitle: formatTierText(equipped.tier),
      };
    }
    const equippedDefense = activeLoadout.defenses.find((entry) => entry.slotId === slot.slotId);
    if (!equippedDefense) {
      return { title: 'Нет турели', subtitle: 'ПРО' };
    }
    return {
      title: DEFENSE_TURRET_CATALOG[equippedDefense.turretId].shortName,
      subtitle: 'ПВО',
    };
  };

  const renderSlotInspector = () => {
    if (!resolvedSelectedSlot) {
      return null;
    }

    if (resolvedSelectedSlot.kind === 'weapon') {
      const equipped = activeLoadout.weapons.find(
        (entry) => entry.slotId === resolvedSelectedSlot.slotId
      );
      const equippedDef = equipped ? WEAPON_CATALOG[equipped.weaponId] : null;
      const nextTier = equipped && equipped.tier < 3 ? ((equipped.tier + 1) as EquipmentTier) : null;
      const upgradeCost =
        equippedDef && nextTier ? equippedDef.tiers[nextTier].upgradeCost : 0;

      return (
        <div className={styles.builderSection}>
          <div className={styles.fortressHeaderRow}>
            <h3 className={styles.sectionTitle}>
              Орудийная площадка ({resolvedSelectedSlot.slotId.toUpperCase()})
            </h3>
            {equipped && equippedDef && nextTier ? (
              <button
                type="button"
                className={styles.tacticalButton}
                disabled={draftProfile.credits < upgradeCost}
                onClick={() => upgradeWeaponInSlot(resolvedSelectedSlot.slotId)}
              >
                Улучшить до {formatTierText(nextTier)} ({upgradeCost} кр.)
              </button>
            ) : null}
          </div>

          <div className={styles.catalogList}>
            {WEAPON_IDS.map((weaponId) => {
              const weaponDef = WEAPON_CATALOG[weaponId];
              const isEquippedHere = equipped?.weaponId === weaponId;
              const isUnlockedByMission = weaponDef.unlockMission <= maxUnlockedMission;
              const tradeInRefund = equipped
                ? calculateWeaponTradeInRefund(equipped.weaponId, equipped.tier)
                : 0;
              const swapCreditDelta = weaponDef.baseCost - tradeInRefund;
              const requiredCredits = Math.max(0, swapCreditDelta);
              const stats = weaponDef.tiers[isEquippedHere && equipped ? equipped.tier : 1];

              return (
                <div
                  key={weaponId}
                  className={`${styles.equipmentOption} ${
                    isEquippedHere ? styles.equipmentOptionActive : ''
                  }`}
                >
                  <div className={styles.equipmentOptionBody}>
                    <span className={styles.equipmentOptionTitle}>
                      {weaponDef.name}
                      {isEquippedHere && equipped ? ` (${formatTierText(equipped.tier)})` : ''}
                    </span>
                    <span className={styles.equipmentOptionDesc}>{weaponDef.description}</span>
                    <span className={styles.equipmentOptionStats}>
                      Урон {stats.damage} • Перезарядка {stats.reloadSeconds}с • ⚡ -{stats.powerCost} • БК -{stats.ammoCost}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={styles.tacticalButton}
                    disabled={
                      isEquippedHere || !isUnlockedByMission || draftProfile.credits < requiredCredits
                    }
                    onClick={() => equipWeaponInSlot(resolvedSelectedSlot.slotId, weaponId)}
                  >
                    {isEquippedHere
                      ? 'Установлено'
                      : !isUnlockedByMission
                        ? `Миссия ${weaponDef.unlockMission}`
                        : swapCreditDelta < 0
                          ? `Заменить (+${Math.abs(swapCreditDelta)} кр.)`
                          : swapCreditDelta === 0
                            ? 'Заменить'
                            : `${swapCreditDelta} кр.`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (resolvedSelectedSlot.kind === 'utility') {
      const equipped = activeLoadout.utilities.find(
        (entry) => entry.slotId === resolvedSelectedSlot.slotId
      );
      const equippedDef = equipped ? UTILITY_CATALOG[equipped.utilityId] : null;
      const nextTier = equipped && equipped.tier < 3 ? ((equipped.tier + 1) as EquipmentTier) : null;
      const upgradeCost =
        equippedDef && nextTier ? equippedDef.tiers[nextTier].upgradeCost : 0;

      return (
        <div className={styles.builderSection}>
          <div className={styles.fortressHeaderRow}>
            <h3 className={styles.sectionTitle}>
              Технический отсек ({resolvedSelectedSlot.slotId.toUpperCase()})
            </h3>
            {equipped && equippedDef && nextTier ? (
              <button
                type="button"
                className={styles.tacticalButton}
                disabled={draftProfile.credits < upgradeCost}
                onClick={() => upgradeUtilityInSlot(resolvedSelectedSlot.slotId)}
              >
                Улучшить до {formatTierText(nextTier)} ({upgradeCost} кр.)
              </button>
            ) : null}
          </div>

          <div className={styles.catalogList}>
            {UTILITY_IDS.map((utilityId) => {
              const utilityDef = UTILITY_CATALOG[utilityId];
              const isEquippedHere = equipped?.utilityId === utilityId;
              const isUnlockedByMission = utilityDef.unlockMission <= maxUnlockedMission;
              const tradeInRefund = equipped
                ? calculateUtilityTradeInRefund(equipped.utilityId, equipped.tier)
                : 0;
              const swapCreditDelta = utilityDef.baseCost - tradeInRefund;
              const requiredCredits = Math.max(0, swapCreditDelta);
              const stats = utilityDef.tiers[isEquippedHere && equipped ? equipped.tier : 1];
              const powerSign = stats.powerDelta >= 0 ? `+${stats.powerDelta}` : `${stats.powerDelta}`;
              const ammoSign = stats.ammoDelta >= 0 ? `+${stats.ammoDelta}` : `${stats.ammoDelta}`;

              return (
                <div
                  key={utilityId}
                  className={`${styles.equipmentOption} ${
                    isEquippedHere ? styles.equipmentOptionActive : ''
                  }`}
                >
                  <div className={styles.equipmentOptionBody}>
                    <span className={styles.equipmentOptionTitle}>
                      {utilityDef.name}
                      {isEquippedHere && equipped ? ` (${formatTierText(equipped.tier)})` : ''}
                    </span>
                    <span className={styles.equipmentOptionDesc}>{utilityDef.description}</span>
                    <span className={styles.equipmentOptionStats}>
                      HP {stats.maxHp} • ⚡ {powerSign} • БК {ammoSign}
                      {stats.shieldCapacity > 0 ? ` • Щит ${stats.shieldCapacity}` : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={styles.tacticalButton}
                    disabled={
                      isEquippedHere || !isUnlockedByMission || draftProfile.credits < requiredCredits
                    }
                    onClick={() => equipUtilityInSlot(resolvedSelectedSlot.slotId, utilityId)}
                  >
                    {isEquippedHere
                      ? 'Установлено'
                      : !isUnlockedByMission
                        ? `Миссия ${utilityDef.unlockMission}`
                        : swapCreditDelta < 0
                          ? `Заменить (+${Math.abs(swapCreditDelta)} кр.)`
                          : swapCreditDelta === 0
                            ? 'Заменить'
                            : `${swapCreditDelta} кр.`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    const equippedDefense = activeLoadout.defenses.find(
      (entry) => entry.slotId === resolvedSelectedSlot.slotId
    );

    return (
      <div className={styles.builderSection}>
        <h3 className={styles.sectionTitle}>
          Точка ПВО / ПРО ({resolvedSelectedSlot.slotId.toUpperCase()})
        </h3>
        <div className={styles.catalogList}>
          {DEFENSE_TURRET_IDS.map((turretId) => {
            const turretDef = DEFENSE_TURRET_CATALOG[turretId];
            const isEquippedHere = equippedDefense?.turretId === turretId;
            const isUnlockedByMission = turretDef.unlockMission <= maxUnlockedMission;
            const tradeInRefund = equippedDefense
              ? Math.floor(DEFENSE_TURRET_CATALOG[equippedDefense.turretId].baseCost * 0.5)
              : 0;
            const swapCreditDelta = turretDef.baseCost - tradeInRefund;
            const requiredCredits = Math.max(0, swapCreditDelta);

            return (
              <div
                key={turretId}
                className={`${styles.equipmentOption} ${
                  isEquippedHere ? styles.equipmentOptionActive : ''
                }`}
              >
                <div className={styles.equipmentOptionBody}>
                  <span className={styles.equipmentOptionTitle}>{turretDef.name}</span>
                  <span className={styles.equipmentOptionDesc}>{turretDef.description}</span>
                  <span className={styles.equipmentOptionStats}>
                    Перехват {Math.round(turretDef.interceptChance * 100)}% • ⚡ -{turretDef.powerCost} • БК -{turretDef.ammoCost}
                  </span>
                </div>
                <button
                  type="button"
                  className={styles.tacticalButton}
                  disabled={
                    isEquippedHere || !isUnlockedByMission || draftProfile.credits < requiredCredits
                  }
                  onClick={() => equipDefenseInSlot(resolvedSelectedSlot.slotId, turretId)}
                >
                  {isEquippedHere
                    ? 'Установлено'
                    : !isUnlockedByMission
                      ? `Миссия ${turretDef.unlockMission}`
                      : swapCreditDelta < 0
                        ? `Заменить (+${Math.abs(swapCreditDelta)} кр.)`
                        : swapCreditDelta === 0
                          ? 'Заменить'
                          : `${swapCreditDelta} кр.`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className={styles.modalBackdrop}>
      <div className={styles.modalPanel}>
        <header className={styles.modalHeader}>
          <div>
            <h2 className={styles.modalHeading}>Бастион — Инженерный штаб</h2>
            <div className={styles.modalSubheading}>
              {activeLayout.name} — {activeLayout.subtitle}
            </div>
          </div>
          <div className={styles.controlButtonsRow}>
            <span className={styles.creditsPill}>Кредиты: {draftProfile.credits}</span>
            <button
              type="button"
              className={`${styles.tacticalButton} ${
                activeTab === 'slots' ? styles.tacticalButtonActive : ''
              }`}
              onClick={() => {
                onPlayClickSound();
                setActiveTab('slots');
              }}
            >
              Отсеки и вооружение
            </button>
            <button
              type="button"
              className={`${styles.tacticalButton} ${
                activeTab === 'perks' ? styles.tacticalButtonActive : ''
              }`}
              onClick={() => {
                onPlayClickSound();
                setActiveTab('perks');
              }}
            >
              Перки ({draftProfile.activePerks.length}/{MAX_ACTIVE_PERKS})
            </button>
          </div>
        </header>

        <div className={styles.modalBody}>
          <div className={styles.fortressPickerRow}>
            {FORTRESS_ORDER.map((fortressId) => {
              const layout = FORTRESS_LAYOUTS[fortressId];
              const isUnlocked = draftProfile.unlockedFortresses.includes(fortressId);
              const isActive = draftProfile.activeFortressId === fortressId;
              const isMissionReached = maxUnlockedMission >= layout.unlockMission;
              const canUnlock = !isUnlocked && isMissionReached && draftProfile.credits >= layout.unlockCost;

              return (
                <button
                  key={fortressId}
                  type="button"
                  className={`${styles.fortressOptionCard} ${
                    isActive ? styles.fortressOptionActive : ''
                  } ${!isUnlocked ? styles.fortressOptionLocked : ''}`}
                  disabled={!isUnlocked && !canUnlock}
                  onClick={() => selectOrUnlockFortress(fortressId)}
                >
                  <span className={styles.equipmentOptionTitle}>{layout.name}</span>
                  <span className={styles.equipmentOptionStats}>
                    HP {layout.baseHp} • Экипаж {layout.crewCapacity}
                  </span>
                  <span className={styles.equipmentOptionDesc}>
                    {isActive
                      ? 'Активная крепость'
                      : isUnlocked
                        ? 'Выбрать планировку'
                        : isMissionReached
                          ? `Открыть за ${layout.unlockCost} кр.`
                          : `Откроется в миссии ${layout.unlockMission}`}
                  </span>
                </button>
              );
            })}
          </div>

          <div className={styles.resourceStrip}>
            <span
              className={`${styles.resourceBadge} ${
                economy.powerNet < 0
                  ? styles.resourceBadgeDanger
                  : economy.powerNet === 0
                    ? styles.resourceBadgeWarn
                    : styles.resourceBadgeOk
              }`}
            >
              Энергия: {economy.powerConsumed}/{economy.powerProduced} (баланс {economy.powerNet >= 0 ? `+${economy.powerNet}` : economy.powerNet})
            </span>
            <span
              className={`${styles.resourceBadge} ${
                economy.ammoNet < 0 ? styles.resourceBadgeDanger : styles.resourceBadgeOk
              }`}
            >
              Боеприпасы: {economy.ammoConsumed}/{economy.ammoProduced} (баланс {economy.ammoNet >= 0 ? `+${economy.ammoNet}` : economy.ammoNet})
            </span>
            <span className={styles.resourceBadge}>
              Прочность каркаса: {economy.fortressMaxHp} HP
            </span>
            <span className={styles.resourceBadge}>
              Гарнизон: {economy.crewCapacity} бойцов
            </span>
          </div>

          {activeTab === 'slots' ? (
            <div className={styles.builderWorkspace}>
              <div className={styles.builderSection}>
                <h3 className={styles.sectionTitle}>Планировка отсеков (нажмите для настройки)</h3>
                <div className={styles.slotGrid}>
                  {orderedSlots.map((slot) => {
                    const summary = renderSlotSummary(slot);
                    const isSelected = resolvedSelectedSlot?.slotId === slot.slotId;
                    const kindClass =
                      slot.kind === 'weapon'
                        ? styles.slotCardWeapon
                        : slot.kind === 'utility'
                          ? styles.slotCardUtility
                          : styles.slotCardDefense;

                    return (
                      <button
                        key={slot.slotId}
                        type="button"
                        className={`${styles.slotCard} ${kindClass} ${
                          isSelected ? styles.slotCardSelected : ''
                        }`}
                        onClick={() => {
                          onPlayClickSound();
                          setSelectedSlotId(slot.slotId);
                        }}
                      >
                        <span className={styles.slotKindLabel}>
                          {slot.slotId.toUpperCase()} • {summary.subtitle}
                        </span>
                        <span className={styles.slotEquipmentName}>{summary.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {renderSlotInspector()}
            </div>
          ) : (
            <div className={styles.builderSection}>
              <h3 className={styles.sectionTitle}>
                Доктрины и перки (активно {draftProfile.activePerks.length} из {MAX_ACTIVE_PERKS})
              </h3>
              <div className={styles.perksGrid}>
                {PERK_IDS.map((perkId) => {
                  const perkDef = PERK_CATALOG[perkId];
                  const isUnlocked = draftProfile.unlockedPerks.includes(perkId);
                  const isActive = draftProfile.activePerks.includes(perkId);
                  const canToggle =
                    isUnlocked && (isActive || draftProfile.activePerks.length < MAX_ACTIVE_PERKS);
                  const canBuy = !isUnlocked && draftProfile.credits >= perkDef.cost;

                  return (
                    <div
                      key={perkId}
                      className={`${styles.perkCard} ${isActive ? styles.perkCardActive : ''}`}
                    >
                      <div className={styles.equipmentOptionBody}>
                        <span className={styles.equipmentOptionTitle}>{perkDef.name}</span>
                        <span className={styles.equipmentOptionDesc}>{perkDef.description}</span>
                      </div>
                      <button
                        type="button"
                        className={`${styles.tacticalButton} ${
                          isActive ? styles.tacticalButtonActive : ''
                        }`}
                        disabled={isUnlocked ? !canToggle : !canBuy}
                        onClick={() => toggleOrUnlockPerk(perkId)}
                      >
                        {isActive
                          ? 'Активен (Снять)'
                          : isUnlocked
                            ? 'Активировать'
                            : `Открыть (${perkDef.cost} кр.)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <footer className={styles.modalFooter}>
          <span className={styles.modalSubheading}>
            Изменения сохраняются и применяются при нажатии «В бой».
          </span>
          <div className={styles.controlButtonsRow}>
            <button type="button" className={styles.secondaryActionButton} onClick={onClose}>
              Отмена
            </button>
            <button
              type="button"
              className={styles.primaryActionButton}
              onClick={() => {
                onPlayClickSound();
                onApplyProfile(draftProfile);
              }}
            >
              В бой
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
