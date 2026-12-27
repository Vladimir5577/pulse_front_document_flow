'use client';

import { useMemo } from 'react';
import { Button } from '@heroui/react';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Diamond,
  Eye,
  Flag,
  House,
  MapPin,
  Shield,
  ShieldCheck,
  Sparkles,
  Volume,
  VolumeOff,
} from '@gravity-ui/icons';
import { getBiomeSpec, getWorldRuleSpec } from './biomes';
import styles from './BastionGame.module.css';
import {
  BASTION_TITLE,
  type ActiveTeamBuffs,
  type SimulationHudSnapshot,
  type TeamSide,
} from './types';
import { getWeaponSpec } from './weapons';

export interface BastionHudProps {
  snapshot: SimulationHudSnapshot;
  viewerSlotIndex?: number | null;
  viewerTeam?: TeamSide | null;
  biomeName?: string;
  campaignTitle?: string | null;
  isMuted: boolean;
  onToggleMute: () => void;
  onOpenLobby: () => void;
  onOpenCampaign?: () => void;
  onFocusFortress: (worldX: number) => void;
  onResetCamera?: () => void;
  onResign?: () => void;
}

interface ActiveBuffBadge {
  key: string;
  label: string;
  color: string;
}

function formatRussianRounds(count: number): string {
  const absCount = Math.abs(Math.floor(count));
  const mod100 = absCount % 100;
  const mod10 = absCount % 10;
  if (mod100 >= 11 && mod100 <= 14) {
    return 'раундов';
  }
  if (mod10 === 1) {
    return 'раунд';
  }
  if (mod10 >= 2 && mod10 <= 4) {
    return 'раунда';
  }
  return 'раундов';
}

function resolveHealthState(currentHp: number, maxHp: number): 'high' | 'medium' | 'low' {
  if (maxHp <= 0) {
    return 'low';
  }
  const ratio = currentHp / maxHp;
  if (ratio > 0.55) {
    return 'high';
  }
  if (ratio > 0.25) {
    return 'medium';
  }
  return 'low';
}

function buildActiveBuffBadges(buffs: ActiveTeamBuffs | undefined): ActiveBuffBadge[] {
  if (!buffs) {
    return [];
  }
  const badges: ActiveBuffBadge[] = [];

  if (buffs.damageMultiplier >= 3) {
    badges.push({ key: 'damage_x3', label: '×3 Урон', color: '#dc2626' });
  } else if (buffs.damageMultiplier >= 2) {
    badges.push({ key: 'damage_x2', label: '×2 Урон', color: '#ef4444' });
  } else if (buffs.damageMultiplier > 1) {
    badges.push({
      key: 'damage_mult',
      label: `×${buffs.damageMultiplier} Урон`,
      color: '#ef4444',
    });
  }

  if (buffs.shotCountMultiplier >= 3) {
    badges.push({ key: 'triple_fan', label: '×3 Веер', color: '#fb923c' });
  } else if (buffs.shotCountMultiplier === 2) {
    badges.push({ key: 'double_volley', label: '×2 Залп', color: '#f97316' });
  }

  if (buffs.radiusMultiplier > 1) {
    const bonusPercent = Math.round((buffs.radiusMultiplier - 1) * 100);
    badges.push({
      key: 'overcharge',
      label: bonusPercent > 0 ? `Сверхзаряд +${bonusPercent}%` : 'Сверхзаряд',
      color: '#f43f5e',
    });
  }

  if (buffs.hasArmorPierce) {
    badges.push({ key: 'armor_pierce', label: 'Пробой', color: '#a855f7' });
  }

  if (buffs.hasSpyglassArc) {
    badges.push({ key: 'spyglass', label: 'Прицел', color: '#06b6d4' });
  }

  if (buffs.hasExtraTurn) {
    badges.push({ key: 'extra_turn', label: '+1 Ход', color: '#10b981' });
  }

  if (buffs.relicWeaponId) {
    const relicSpec = getWeaponSpec(buffs.relicWeaponId);
    badges.push({
      key: `relic_${buffs.relicWeaponId}`,
      label: `Реликвия: ${relicSpec.shortName}`,
      color: '#c084fc',
    });
  }

  return badges;
}

function resolveTurnIndicator(
  snapshot: SimulationHudSnapshot,
  viewerSlotIndex: number | null | undefined,
  viewerTeam: TeamSide | null,
): { label: string; kind: 'self' | 'ally' | 'bot' | 'enemy' | 'build' } {
  if (snapshot.phase === 'victory') {
    const winnerLabel = snapshot.winnerTeam === 0 ? 'Победа Стражей' : 'Победа Осадников';
    return { label: winnerLabel, kind: 'build' };
  }

  if (snapshot.phase === 'build') {
    return { label: 'Фаза строительства!', kind: 'build' };
  }

  if (viewerSlotIndex !== null && viewerSlotIndex !== undefined) {
    if (snapshot.activeSlotIndex === viewerSlotIndex) {
      return { label: 'Ваш ход', kind: 'self' };
    }
    if (snapshot.activeSlotIsBot) {
      return { label: 'Ход бота', kind: 'bot' };
    }
    if (viewerTeam !== null && snapshot.activeTeam === viewerTeam) {
      return { label: 'Ход союзника', kind: 'ally' };
    }
    return { label: 'Ход соперника', kind: 'enemy' };
  }

  if (snapshot.activeSlotIsBot) {
    return { label: 'Ход бота', kind: 'bot' };
  }

  return { label: 'Ваш ход', kind: 'self' };
}

export function BastionHud({
  snapshot,
  viewerSlotIndex,
  viewerTeam,
  biomeName,
  campaignTitle,
  isMuted,
  onToggleMute,
  onOpenLobby,
  onOpenCampaign,
  onFocusFortress,
  onResetCamera,
  onResign,
}: BastionHudProps) {
  const resolvedBiomeName = biomeName ?? getBiomeSpec(snapshot.biomeId).name;

  const activePlayer = useMemo(
    () =>
      snapshot.players.find((player) => player.slotIndex === snapshot.activeSlotIndex) ??
      snapshot.players[0],
    [snapshot.activeSlotIndex, snapshot.players],
  );

  const viewerPlayer = useMemo(() => {
    if (viewerSlotIndex === null || viewerSlotIndex === undefined) {
      return null;
    }
    return snapshot.players.find((player) => player.slotIndex === viewerSlotIndex) ?? null;
  }, [snapshot.players, viewerSlotIndex]);

  const resolvedViewerTeam = viewerTeam ?? viewerPlayer?.team ?? null;

  const teamZeroFortresses = useMemo(
    () => snapshot.fortresses.filter((fortress) => fortress.team === 0),
    [snapshot.fortresses],
  );

  const teamOneFortresses = useMemo(
    () => snapshot.fortresses.filter((fortress) => fortress.team === 1),
    [snapshot.fortresses],
  );

  const teamZeroAliveCount = teamZeroFortresses.filter((fortress) => fortress.isAlive).length;
  const teamOneAliveCount = teamOneFortresses.filter((fortress) => fortress.isAlive).length;

  const activeBuffBadges = useMemo(
    () => buildActiveBuffBadges(activePlayer?.buffs),
    [activePlayer],
  );

  const worldRuleSpecs = useMemo(
    () => snapshot.worldRules.map((ruleId) => getWorldRuleSpec(ruleId)),
    [snapshot.worldRules],
  );

  const turnIndicator = resolveTurnIndicator(snapshot, viewerSlotIndex, resolvedViewerTeam);
  const roundedWind = Math.round(snapshot.wind);
  const isWindCalm = roundedWind === 0;
  const windStrength = Math.abs(roundedWind);
  const isBuildPhase = snapshot.phase === 'build' || snapshot.roundsUntilBuild <= 0;

  const buildCountdownLabel =
    snapshot.phase === 'victory'
      ? 'Осада завершена'
      : isBuildPhase
        ? 'Фаза строительства!'
        : `До стройки: ${snapshot.roundsUntilBuild} ${formatRussianRounds(snapshot.roundsUntilBuild)}`;

  const renderFortressCard = (fortress: SimulationHudSnapshot['fortresses'][number]) => {
    const hpPercent =
      fortress.kingMaxHp > 0
        ? Math.max(0, Math.min(100, (fortress.kingHp / fortress.kingMaxHp) * 100))
        : 0;
    const healthState = resolveHealthState(fortress.kingHp, fortress.kingMaxHp);
    const isActiveFortress = activePlayer?.fortressId === fortress.id && snapshot.phase !== 'victory';

    return (
      <button
        key={fortress.id}
        type="button"
        className={styles.kingCard}
        data-active={isActiveFortress ? 'true' : 'false'}
        data-alive={fortress.isAlive ? 'true' : 'false'}
        aria-label={`Навести камеру на ${fortress.name}`}
        onClick={() => onFocusFortress(fortress.centerX)}
      >
        <div className={styles.kingCardHeader}>
          <span className={styles.kingNameWrap}>
            <span
              className={styles.bannerSwatch}
              style={{ backgroundColor: fortress.bannerColor }}
              aria-hidden
            />
            <span className={styles.kingName}>{fortress.name}</span>
          </span>
          <span className={styles.kingHpNumbers}>
            {fortress.isAlive
              ? `${Math.max(0, Math.round(fortress.kingHp))}/${Math.round(fortress.kingMaxHp)}`
              : 'Пал'}
          </span>
        </div>

        <div
          className={styles.kingHpTrack}
          role="progressbar"
          aria-label={`Здоровье короля: ${fortress.name}`}
          aria-valuemin={0}
          aria-valuemax={Math.round(fortress.kingMaxHp)}
          aria-valuenow={Math.max(0, Math.round(fortress.kingHp))}
        >
          <div
            className={styles.kingHpFill}
            data-health-state={healthState}
            style={{ width: `${hpPercent}%` }}
          />
        </div>

        <div className={styles.kingCardFooter}>
          <span className={styles.kingMetaRow}>
            <span>Стены: {fortress.blockCount}</span>
            {fortress.aegisShield > 0 && (
              <span className={styles.aegisChip}>
                <ShieldCheck aria-hidden />
                +{Math.round(fortress.aegisShield)}
              </span>
            )}
          </span>
          <span className={styles.kingFocusHint}>
            <MapPin aria-hidden />
            Камера
          </span>
        </div>
      </button>
    );
  };

  return (
    <>
      <header className={styles.headerBar}>
        <div className={styles.headerTitleGroup}>
          <h2 className={styles.headerTitle}>
            <span className={styles.headerCrest} aria-hidden>
              <Shield />
            </span>
            {BASTION_TITLE}
          </h2>

          <div className={styles.headerMeta}>
            <span className={styles.biomeChip}>
              {snapshot.campaignLevel !== null
                ? campaignTitle
                  ? `Ур. ${snapshot.campaignLevel} · ${campaignTitle}`
                  : `Кампания · Ур. ${snapshot.campaignLevel} · ${resolvedBiomeName}`
                : resolvedBiomeName}
            </span>

            <span className={styles.turnPill} data-turn-kind={turnIndicator.kind}>
              <span>{turnIndicator.label}</span>
              {snapshot.phase !== 'victory' && (
                <span className={styles.turnSlotName}>· {snapshot.activeSlotLabel}</span>
              )}
            </span>
          </div>
        </div>

        <div className={styles.headerActions}>
          <Button
            className={styles.headerIconButton}
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label={isMuted ? 'Включить звук' : 'Выключить звук'}
            onPress={onToggleMute}
          >
            {isMuted ? <VolumeOff aria-hidden /> : <Volume aria-hidden />}
          </Button>

          {onOpenCampaign && (
            <Button
              className={styles.headerActionButton}
              size="sm"
              variant="outline"
              onPress={onOpenCampaign}
            >
              <Flag aria-hidden />
              Кампания
            </Button>
          )}

          <Button
            className={styles.headerActionButton}
            size="sm"
            variant="secondary"
            onPress={onOpenLobby}
          >
            <House aria-hidden />
            Лобби
          </Button>

          {onResign && snapshot.phase !== 'victory' && (
            <Button
              className={styles.headerActionButton}
              size="sm"
              variant="ghost"
              onPress={onResign}
            >
              Сдаться
            </Button>
          )}
        </div>
      </header>

      <section className={styles.hudTop} aria-label="Состояние цитаделей и погоды">
        <div className={styles.hudTeamGroup} data-team="0">
          <div className={styles.hudTeamHeader}>
            <span className={styles.hudTeamLabel} data-team="0">
              <Shield aria-hidden />
              Стражи
            </span>
            <span className={styles.hudTeamSummary}>
              Крепости: {teamZeroAliveCount}/{teamZeroFortresses.length}
            </span>
          </div>
          <div className={styles.hudFortressGrid}>
            {teamZeroFortresses.map(renderFortressCard)}
          </div>
        </div>

        <div className={styles.hudCenterCluster}>
          <div className={styles.roundBadge}>
            <span className={styles.roundNumberText}>Раунд {snapshot.roundNumber}</span>
            <span
              className={styles.buildCountdownText}
              data-build-active={isBuildPhase ? 'true' : 'false'}
            >
              {buildCountdownLabel}
            </span>
          </div>

          <div
            className={styles.windBadge}
            data-calm={isWindCalm ? 'true' : 'false'}
            aria-label={
              isWindCalm
                ? 'Ветер: штиль'
                : `Ветер ${roundedWind > 0 ? 'вправо' : 'влево'}, сила ${windStrength}`
            }
          >
            {isWindCalm ? (
              <>
                <Compass aria-hidden />
                <span>Штиль</span>
              </>
            ) : roundedWind > 0 ? (
              <>
                <span>Ветер {windStrength}</span>
                <ArrowRight aria-hidden />
              </>
            ) : (
              <>
                <ArrowLeft aria-hidden />
                <span>Ветер {windStrength}</span>
              </>
            )}
          </div>

          {activePlayer && (
            <div className={styles.goldBadge} title="Инженерное золото активного игрока">
              <Diamond className={styles.goldIcon} aria-hidden />
              <span>Золото: {Math.round(activePlayer.gold)} з.</span>
            </div>
          )}
        </div>

        <div className={styles.hudTeamGroup} data-team="1">
          <div className={styles.hudTeamHeader}>
            <span className={styles.hudTeamLabel} data-team="1">
              <Shield aria-hidden />
              Осадники
            </span>
            <span className={styles.hudTeamSummary}>
              Крепости: {teamOneAliveCount}/{teamOneFortresses.length}
            </span>
          </div>
          <div className={styles.hudFortressGrid}>
            {teamOneFortresses.map(renderFortressCard)}
          </div>
        </div>
      </section>

      {(worldRuleSpecs.length > 0 ||
        activeBuffBadges.length > 0 ||
        (viewerPlayer && activePlayer && viewerPlayer.slotIndex !== activePlayer.slotIndex) ||
        snapshot.fortresses.length > 2 ||
        onResetCamera) && (
        <div className={styles.hudMetaStrip}>
          <div className={styles.hudChipsRow}>
            {viewerPlayer && activePlayer && viewerPlayer.slotIndex !== activePlayer.slotIndex && (
              <span className={styles.buffChip}>
                <Diamond className={styles.goldIcon} aria-hidden />
                Ваша казна: {Math.round(viewerPlayer.gold)} з.
              </span>
            )}

            {activeBuffBadges.map((badge) => (
              <span key={badge.key} className={styles.buffChip}>
                <Sparkles aria-hidden style={{ color: badge.color }} />
                {badge.label}
              </span>
            ))}

            {worldRuleSpecs.map((rule) => (
              <span key={rule.id} className={styles.worldRuleChip} title={rule.description}>
                <span
                  className={styles.ruleDot}
                  style={{ backgroundColor: rule.badgeColor }}
                  aria-hidden
                />
                {rule.name}
              </span>
            ))}
          </div>

          {(snapshot.fortresses.length > 2 || onResetCamera) && (
            <div className={styles.cameraJumpBar} aria-label="Быстрый переход камеры к крепостям">
              <span className={styles.cameraJumpLabel}>Обзор:</span>
              {snapshot.fortresses.map((fortress) => (
                <Button
                  key={`jump-${fortress.id}`}
                  className={styles.cameraJumpButton}
                  size="sm"
                  variant="outline"
                  onPress={() => onFocusFortress(fortress.centerX)}
                >
                  <span
                    className={styles.bannerSwatch}
                    style={{ backgroundColor: fortress.bannerColor }}
                    aria-hidden
                  />
                  {fortress.name}
                </Button>
              ))}
              {onResetCamera && (
                <Button
                  className={styles.cameraJumpButton}
                  size="sm"
                  variant="ghost"
                  onPress={onResetCamera}
                >
                  <Eye aria-hidden />
                  Вся арена
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
