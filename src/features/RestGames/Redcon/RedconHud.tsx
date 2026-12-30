'use client';

import { WEAPON_CATALOG } from './catalog';
import styles from './RedconGame.module.css';
import type {
  AmmoDeficitLevel,
  EquipmentTier,
  HudSnapshot,
  SoldierActivity,
  WeaponFireModeId,
} from './types';

export interface RedconTopBarProps {
  hud: HudSnapshot;
  isMuted: boolean;
  onTogglePause: () => void;
  onToggleSpeed: () => void;
  onOpenFortressBuilder: () => void;
  onOpenCampaignMap: () => void;
  onToggleMute: () => void;
}

export interface RedconBottomDeckProps {
  hud: HudSnapshot;
  enemyRoomLabelsById: Record<string, string>;
  pendingAirshipRoomId: string | null;
  onSelectWeaponRoom: (roomId: string) => void;
  onToggleRoomPower: (roomId: string) => void;
  onToggleWeaponHoldFire: (weaponRoomId: string) => void;
  onToggleWeaponVolleySync: (weaponRoomId: string) => void;
  onSetWeaponFireMode: (weaponRoomId: string, fireModeId: WeaponFireModeId) => void;
  onFireSyncedVolley: () => void;
  onSetAllHoldFire: (isHoldFire: boolean) => void;
  onActivateScrambler: (roomId: string) => void;
  onToggleAirshipTargeting: (roomId: string) => void;
  onSelectSoldier: (soldierId: string) => void;
}

function formatBattleClock(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function formatRomanTier(tier: EquipmentTier): string {
  switch (tier) {
    case 1:
      return 'Mk I';
    case 2:
      return 'Mk II';
    case 3:
      return 'Mk III';
  }
}

function getAmmoDeficitBadgeClass(level: AmmoDeficitLevel): string {
  switch (level) {
    case 'none':
      return styles.resourceBadgeOk;
    case 'low':
      return styles.resourceBadgeWarn;
    case 'critical':
    case 'depleted':
      return styles.resourceBadgeDanger;
  }
}

function getAmmoDeficitSuffix(level: AmmoDeficitLevel): string {
  switch (level) {
    case 'none':
      return '';
    case 'low':
      return ' (-25%)';
    case 'critical':
      return ' (-50%)';
    case 'depleted':
      return ' (ДЕФИЦИТ)';
  }
}

function formatSoldierActivityLabel(activity: SoldierActivity): string {
  switch (activity) {
    case 'idle':
      return 'Ожидает';
    case 'moving':
      return 'Марш';
    case 'manning':
      return 'На посту';
    case 'repairing':
      return 'Ремонт';
    case 'extinguishing':
      return 'Тушение';
    case 'fighting':
      return 'Бой';
    case 'healing':
      return 'Лечение';
    case 'stunned':
      return 'Оглушён';
  }
}

function clampPercent(current: number, maximum: number): number {
  if (maximum <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, (current / maximum) * 100));
}

export function RedconTopBar({
  hud,
  isMuted,
  onTogglePause,
  onToggleSpeed,
  onOpenFortressBuilder,
  onOpenCampaignMap,
  onToggleMute,
}: RedconTopBarProps) {
  const playerHpPercent = clampPercent(hud.player.hp, hud.player.maxHp);
  const playerShieldPercent = clampPercent(hud.player.shieldHp, hud.player.shieldMaxHp);
  const enemyHpPercent = clampPercent(hud.enemy.hp, hud.enemy.maxHp);
  const enemyShieldPercent = clampPercent(hud.enemy.shieldHp, hud.enemy.shieldMaxHp);

  const playerPowerClass =
    hud.player.powerNet < 0
      ? styles.resourceBadgeDanger
      : hud.player.powerNet === 0
        ? styles.resourceBadgeWarn
        : styles.resourceBadgeOk;

  const playerAmmoClass = getAmmoDeficitBadgeClass(hud.player.ammoDeficitLevel);

  return (
    <header className={styles.topBar}>
      <div className={styles.fortressCluster}>
        <div className={styles.fortressHeaderRow}>
          <span className={styles.fortressName}>{hud.player.name}</span>
          <span className={styles.fortressStatText}>
            HP {hud.player.hp} / {hud.player.maxHp}
          </span>
        </div>
        <div className={styles.barTrack}>
          <div className={styles.barFillHpPlayer} style={{ width: `${playerHpPercent}%` }} />
        </div>
        {hud.player.shieldMaxHp > 0 ? (
          <div className={styles.shieldBarTrack}>
            <div className={styles.barFillShield} style={{ width: `${playerShieldPercent}%` }} />
          </div>
        ) : null}
        <div className={styles.resourceStrip}>
          <span className={`${styles.resourceBadge} ${playerPowerClass}`}>
            ⚡ {hud.player.powerConsumed}/{hud.player.powerProduced}
            {hud.player.powerNet < 0 ? ' ДЕФИЦИТ' : ''}
          </span>
          <span className={`${styles.resourceBadge} ${playerAmmoClass}`}>
            ◆ БК {hud.player.ammoConsumed}/{hud.player.ammoProduced}
            {getAmmoDeficitSuffix(hud.player.ammoDeficitLevel)}
          </span>
          {hud.player.shieldMaxHp > 0 ? (
            <span className={`${styles.resourceBadge} ${styles.resourceBadgeShield}`}>
              Щит {hud.player.shieldHp}/{hud.player.shieldMaxHp}
            </span>
          ) : null}
          <span className={styles.resourceBadge}>
            Экипаж {hud.player.crewAlive}/{hud.player.crewTotal}
          </span>
        </div>
      </div>

      <div className={styles.centerControls}>
        <div className={styles.missionTitleRow}>
          <span className={styles.missionTitleStrong}>
            Миссия {hud.missionNumber}: {hud.missionTitle}
          </span>
          <span>•</span>
          <span>{formatBattleClock(hud.elapsedSeconds)}</span>
        </div>
        <div className={styles.controlButtonsRow}>
          <button
            type="button"
            className={`${styles.tacticalButton} ${hud.isPaused ? styles.tacticalButtonActive : ''}`}
            onClick={onTogglePause}
            title="Активная пауза (Пробел)"
          >
            {hud.isPaused ? '▶ Продолжить' : '⏸ Пауза'}
          </button>
          <button
            type="button"
            className={`${styles.tacticalButton} ${hud.speed === 2 ? styles.tacticalButtonActive : ''}`}
            onClick={onToggleSpeed}
            title="Скорость боя (F)"
          >
            {hud.speed === 2 ? '2× Быстро' : '1× Норма'}
          </button>
          <button
            type="button"
            className={styles.tacticalButton}
            onClick={onOpenFortressBuilder}
          >
            Крепость
          </button>
          <button
            type="button"
            className={styles.tacticalButton}
            onClick={onOpenCampaignMap}
          >
            Кампания
          </button>
          <button
            type="button"
            className={`${styles.tacticalButton} ${isMuted ? styles.tacticalButtonAccent : ''}`}
            onClick={onToggleMute}
            title="Звук"
          >
            {isMuted ? '🔇 Без звука' : '🔊 Звук'}
          </button>
        </div>
      </div>

      <div className={`${styles.fortressCluster} ${styles.fortressClusterEnemy}`}>
        <div className={styles.fortressHeaderRow}>
          <span className={styles.fortressStatText}>
            HP {hud.enemy.hp} / {hud.enemy.maxHp}
          </span>
          <span className={`${styles.fortressName} ${styles.fortressNameEnemy}`}>
            {hud.enemy.name}
          </span>
        </div>
        <div className={styles.barTrack}>
          <div className={styles.barFillHpEnemy} style={{ width: `${enemyHpPercent}%` }} />
        </div>
        {hud.enemy.shieldMaxHp > 0 ? (
          <div className={styles.shieldBarTrack}>
            <div
              className={styles.barFillShieldEnemy}
              style={{ width: `${enemyShieldPercent}%` }}
            />
          </div>
        ) : null}
        <div className={styles.resourceStrip}>
          <span className={styles.resourceBadge}>{hud.enemyCommander}</span>
          {hud.enemy.shieldMaxHp > 0 ? (
            <span className={`${styles.resourceBadge} ${styles.resourceBadgeShield}`}>
              Щит {hud.enemy.shieldHp}/{hud.enemy.shieldMaxHp}
            </span>
          ) : null}
          <span className={styles.resourceBadge}>
            Экипаж {hud.enemy.crewAlive}/{hud.enemy.crewTotal}
          </span>
        </div>
      </div>
    </header>
  );
}

export function RedconBottomDeck({
  hud,
  enemyRoomLabelsById,
  pendingAirshipRoomId,
  onSelectWeaponRoom,
  onToggleRoomPower,
  onToggleWeaponHoldFire,
  onToggleWeaponVolleySync,
  onSetWeaponFireMode,
  onFireSyncedVolley,
  onSetAllHoldFire,
  onActivateScrambler,
  onToggleAirshipTargeting,
  onSelectSoldier,
}: RedconBottomDeckProps) {
  const syncedWeapons = hud.weapons.filter((weapon) => weapon.isVolleySynced && !weapon.isDestroyed);
  const readySyncedCount = syncedWeapons.filter(
    (weapon) => weapon.isReady && weapon.isPowered && Boolean(weapon.targetRoomId)
  ).length;
  const activeWeapons = hud.weapons.filter((weapon) => !weapon.isDestroyed);
  const areAllHoldFire = activeWeapons.length > 0 && activeWeapons.every((weapon) => weapon.isHoldFire);

  return (
    <section className={styles.bottomDeck}>
      <div className={styles.commandStrip}>
        <div className={styles.commandGroup}>
          <button
            type="button"
            className={`${styles.tacticalButton} ${readySyncedCount > 0 ? styles.tacticalButtonAccent : ''}`}
            disabled={readySyncedCount === 0}
            onClick={onFireSyncedVolley}
            title="Синхронизированный залп всех отмеченных (◎) орудий"
          >
            ◎ Залп ({readySyncedCount}/{syncedWeapons.length})
          </button>
          <button
            type="button"
            className={`${styles.tacticalButton} ${areAllHoldFire ? styles.tacticalButtonActive : ''}`}
            onClick={() => onSetAllHoldFire(!areAllHoldFire)}
          >
            {areAllHoldFire ? '▶ Огонь по цели' : '⏸ Удержать огонь'}
          </button>

          {hud.abilities.map((ability) => {
            const isAirshipAbility = ability.utilityId === 'fleet_command';
            const isTargetingAirship = isAirshipAbility && pendingAirshipRoomId === ability.roomId;
            const label = ability.utilityId === 'scrambler' ? 'Помехи' : 'Десант';
            const cooldownLabel = ability.cooldownRemaining > 0 ? ` (${ability.cooldownRemaining}с)` : '';

            return (
              <button
                key={ability.roomId}
                type="button"
                className={`${styles.tacticalButton} ${
                  isTargetingAirship
                    ? styles.tacticalButtonAccent
                    : ability.isReady
                      ? styles.tacticalButtonCyan
                      : ''
                }`}
                disabled={!ability.isReady && !isTargetingAirship}
                onClick={() => {
                  if (isAirshipAbility) {
                    onToggleAirshipTargeting(ability.roomId);
                  } else {
                    onActivateScrambler(ability.roomId);
                  }
                }}
                title={ability.name}
              >
                {isAirshipAbility ? '✈ ' : '⚡ '}
                {label}
                {cooldownLabel}
              </button>
            );
          })}
        </div>

        <div className={styles.soldierStrip}>
          {hud.soldiers.map((soldier, index) => {
            const hpPercent = clampPercent(soldier.hp, soldier.maxHp);
            const shortSoldierName = soldier.name.split(' ').slice(-1)[0] ?? soldier.name;
            const isBoarding = soldier.currentFortressSide === 'enemy';
            return (
              <button
                key={soldier.soldierId}
                type="button"
                className={`${styles.soldierPill} ${soldier.isSelected ? styles.soldierPillSelected : ''}`}
                onClick={() => onSelectSoldier(soldier.soldierId)}
                title={`${soldier.name} (${soldier.hp}/${soldier.maxHp} HP) — клавиша ${index + 1}`}
              >
                <span className={styles.soldierHotkey}>{index + 1}</span>
                <div className={styles.soldierDetails}>
                  <span>
                    {shortSoldierName}
                    {isBoarding ? ' ⚔' : ''}
                  </span>
                  <div className={styles.soldierHpTrack}>
                    <div className={styles.soldierHpFill} style={{ width: `${hpPercent}%` }} />
                  </div>
                  <span className={styles.soldierActivityLabel}>
                    {formatSoldierActivityLabel(soldier.activity)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.weaponRow}>
        {hud.weapons.map((weapon) => {
          const weaponDefinition = WEAPON_CATALOG[weapon.weaponId];
          const isSelected = hud.selectedWeaponRoomId === weapon.roomId;
          const reloadPercent = Math.max(0, Math.min(100, Math.round(weapon.reloadRatio * 100)));
          const targetLabel = weapon.targetRoomId
            ? enemyRoomLabelsById[weapon.targetRoomId] ?? 'Цель'
            : 'Нет цели';

          let statusBadgeText = '';
          if (weapon.isDestroyed) {
            statusBadgeText = 'РАЗРУШЕНО';
          } else if (weapon.empStunTimer > 0) {
            statusBadgeText = `ЭМИ ${Math.ceil(weapon.empStunTimer)}с`;
          } else if (!weapon.isPowered) {
            statusBadgeText = 'НЕТ ТОКА';
          } else if (weapon.isManned) {
            statusBadgeText = '★ РАСЧЁТ';
          }

          return (
            <div
              key={weapon.roomId}
              role="button"
              tabIndex={0}
              className={`${styles.weaponCard} ${
                isSelected ? styles.weaponCardSelected : ''
              } ${weapon.isDestroyed ? styles.weaponCardDestroyed : ''}`}
              onClick={() => onSelectWeaponRoom(weapon.roomId)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelectWeaponRoom(weapon.roomId);
                }
              }}
            >
              <div className={styles.weaponCardHeader}>
                <span className={styles.weaponTitle}>{weapon.shortName}</span>
                <span className={styles.weaponTierBadge}>{formatRomanTier(weapon.tier)}</span>
              </div>

              <div className={styles.weaponTargetRow}>
                <span className={weapon.targetRoomId ? styles.weaponTargetAssigned : undefined}>
                  {targetLabel}
                </span>
                {statusBadgeText ? <span>{statusBadgeText}</span> : <span>{reloadPercent}%</span>}
              </div>

              <div className={styles.reloadBarTrack}>
                <div
                  className={`${styles.reloadBarFill} ${weapon.isReady ? styles.reloadBarReady : ''}`}
                  style={{ width: `${reloadPercent}%` }}
                />
              </div>

              <div className={styles.weaponActionsRow}>
                <div className={styles.weaponToggleGroup}>
                  <button
                    type="button"
                    className={`${styles.miniIconButton} ${
                      weapon.isPowered ? styles.miniIconButtonActive : ''
                    }`}
                    title="Переключить питание орудия"
                    onClick={(event) => {
                      event.stopPropagation();
                      onToggleRoomPower(weapon.roomId);
                    }}
                  >
                    ⚡
                  </button>
                  <button
                    type="button"
                    className={`${styles.miniIconButton} ${
                      weapon.isHoldFire ? styles.miniIconButtonWarn : ''
                    }`}
                    title="Удерживать огонь"
                    onClick={(event) => {
                      event.stopPropagation();
                      onToggleWeaponHoldFire(weapon.roomId);
                    }}
                  >
                    ⏸
                  </button>
                  <button
                    type="button"
                    className={`${styles.miniIconButton} ${
                      weapon.isVolleySynced ? styles.miniIconButtonWarn : ''
                    }`}
                    title="Синхронизация залпа"
                    onClick={(event) => {
                      event.stopPropagation();
                      onToggleWeaponVolleySync(weapon.roomId);
                    }}
                  >
                    ◎
                  </button>
                </div>

                {weaponDefinition.fireModes.length > 1 ? (
                  <div className={styles.fireModeGroup}>
                    {weaponDefinition.fireModes.map((fireMode) => (
                      <button
                        key={fireMode.id}
                        type="button"
                        className={`${styles.fireModeButton} ${
                          weapon.fireModeId === fireMode.id ? styles.fireModeButtonActive : ''
                        }`}
                        title={`${fireMode.name}: ${fireMode.description}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          onSetWeaponFireMode(weapon.roomId, fireMode.id);
                        }}
                      >
                        {fireMode.shortLabel}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
