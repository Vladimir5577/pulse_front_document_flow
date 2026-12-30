'use client';

import { useState } from 'react';
import { Leaderboard } from '../Leaderboard';
import { CAMPAIGN_MISSIONS, getCampaignMission } from './campaign';
import { FORTRESS_LAYOUTS } from './fortresses';
import styles from './RedconGame.module.css';
import type { AiDifficulty, PlayerProfile } from './types';

export interface CampaignMapModalProps {
  profile: PlayerProfile;
  activeMissionNumber: number;
  onSelectMission: (missionNumber: number) => void;
  onClose: () => void;
  onPlayClickSound: () => void;
}

function formatDifficultyLabel(difficulty: AiDifficulty): string {
  switch (difficulty) {
    case 'recruit':
      return 'Новобранец';
    case 'veteran':
      return 'Ветеран';
    case 'commander':
      return 'Командир';
    case 'general':
      return 'Генерал';
    case 'tyrant':
      return 'Тиран';
  }
}

export function CampaignMapModal({
  profile,
  activeMissionNumber,
  onSelectMission,
  onClose,
  onPlayClickSound,
}: CampaignMapModalProps) {
  const [inspectedMissionNumber, setInspectedMissionNumber] = useState<number>(activeMissionNumber);
  const inspectedMission = getCampaignMission(inspectedMissionNumber);
  const isInspectedUnlocked = inspectedMission.missionNumber <= profile.highestUnlockedMission;
  const isInspectedCompleted = profile.completedMissions.includes(inspectedMission.missionNumber);
  const inspectedMedals = profile.medalsByMission[inspectedMission.missionNumber] ?? [];
  const enemyFortressLayout = FORTRESS_LAYOUTS[inspectedMission.enemyFortressId];

  return (
    <div className={styles.modalBackdrop}>
      <div className={styles.modalPanel}>
        <header className={styles.modalHeader}>
          <div>
            <h2 className={styles.modalHeading}>Бастион — Карта кампании</h2>
            <div className={styles.modalSubheading}>
              Пройдено миссий: {profile.completedMissions.length} / {CAMPAIGN_MISSIONS.length} • Уровень командира: {profile.level}
            </div>
          </div>
          <span className={styles.creditsPill}>Кредиты: {profile.credits}</span>
        </header>

        <div className={styles.modalBody}>
          <div className={styles.campaignSplit}>
            <div className={styles.missionList}>
              {CAMPAIGN_MISSIONS.map((mission) => {
                const isUnlocked = mission.missionNumber <= profile.highestUnlockedMission;
                const isCompleted = profile.completedMissions.includes(mission.missionNumber);
                const isSelected = mission.missionNumber === inspectedMissionNumber;

                return (
                  <button
                    key={mission.id}
                    type="button"
                    className={`${styles.missionRowButton} ${
                      isSelected ? styles.missionRowSelected : ''
                    } ${!isUnlocked ? styles.missionRowLocked : ''}`}
                    onClick={() => {
                      onPlayClickSound();
                      setInspectedMissionNumber(mission.missionNumber);
                    }}
                  >
                    <div className={styles.controlButtonsRow}>
                      <span className={styles.missionNumberBadge}>
                        {String(mission.missionNumber).padStart(2, '0')}
                      </span>
                      <div className={styles.equipmentOptionBody}>
                        <span className={styles.equipmentOptionTitle}>{mission.title}</span>
                        <span className={styles.equipmentOptionDesc}>
                          {mission.sectorName} • {mission.enemyCommander}
                        </span>
                      </div>
                    </div>

                    <div className={styles.badgeRow}>
                      {mission.isBossMission ? (
                        <span className={`${styles.statusBadge} ${styles.statusBadgeBoss}`}>
                          БОСС
                        </span>
                      ) : null}
                      {isCompleted ? (
                        <span className={`${styles.statusBadge} ${styles.statusBadgeCompleted}`}>
                          Пройдена
                        </span>
                      ) : isUnlocked ? (
                        <span className={`${styles.statusBadge} ${styles.statusBadgeAvailable}`}>
                          Доступна
                        </span>
                      ) : (
                        <span className={styles.statusBadge}>Закрыта</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <aside className={styles.missionDossier}>
              <div className={styles.badgeRow}>
                <span className={styles.statusBadge}>
                  Миссия {inspectedMission.missionNumber}
                </span>
                <span className={styles.statusBadge}>
                  {formatDifficultyLabel(inspectedMission.aiDifficulty)}
                </span>
                {inspectedMission.isBossMission ? (
                  <span className={`${styles.statusBadge} ${styles.statusBadgeBoss}`}>
                    Укреплённый босс
                  </span>
                ) : null}
                {isInspectedCompleted ? (
                  <span className={`${styles.statusBadge} ${styles.statusBadgeCompleted}`}>
                    Выполнена
                  </span>
                ) : null}
              </div>

              <div>
                <h3 className={styles.modalHeading}>{inspectedMission.title}</h3>
                <div className={styles.modalSubheading}>{inspectedMission.sectorName}</div>
              </div>

              <div className={styles.outcomeStatsGrid}>
                <div className={styles.outcomeStatBox}>
                  <span className={styles.outcomeStatLabel}>Командир Круксов</span>
                  <span className={styles.equipmentOptionTitle}>{inspectedMission.enemyCommander}</span>
                  <span className={styles.equipmentOptionDesc}>{inspectedMission.commanderTitle}</span>
                </div>
                <div className={styles.outcomeStatBox}>
                  <span className={styles.outcomeStatLabel}>Укрепление врага</span>
                  <span className={styles.equipmentOptionTitle}>{enemyFortressLayout.name}</span>
                  <span className={styles.equipmentOptionDesc}>
                    Гарнизон: {inspectedMission.enemyCrewCount} бойцов
                  </span>
                </div>
                <div className={styles.outcomeStatBox}>
                  <span className={styles.outcomeStatLabel}>Награда за победу</span>
                  <span className={styles.outcomeStatValue}>+{inspectedMission.creditReward} кр.</span>
                </div>
                <div className={styles.outcomeStatBox}>
                  <span className={styles.outcomeStatLabel}>Опыт командира</span>
                  <span className={styles.outcomeStatValue}>+{inspectedMission.xpReward} XP</span>
                </div>
              </div>

              <p className={styles.outcomeDebrief}>{inspectedMission.briefing}</p>

              <div className={styles.hintBox}>
                <strong>Тактическая сводка:</strong> {inspectedMission.tacticalHint}
              </div>

              {inspectedMedals.length > 0 ? (
                <div className={styles.medalsRow}>
                  {inspectedMedals.map((medal) => (
                    <span key={medal} className={styles.medalChip}>
                      ★ {medal}
                    </span>
                  ))}
                </div>
              ) : null}

              <Leaderboard game="bastion" />
            </aside>
          </div>
        </div>

        <footer className={styles.modalFooter}>
          <span className={styles.modalSubheading}>
            {isInspectedUnlocked
              ? 'Готово к развёртыванию артиллерийской позиции.'
              : 'Завершите предыдущую миссию, чтобы открыть этот сектор.'}
          </span>
          <div className={styles.controlButtonsRow}>
            <button type="button" className={styles.secondaryActionButton} onClick={onClose}>
              Закрыть
            </button>
            <button
              type="button"
              className={styles.primaryActionButton}
              disabled={!isInspectedUnlocked}
              onClick={() => {
                onPlayClickSound();
                onSelectMission(inspectedMission.missionNumber);
              }}
            >
              Выбрать миссию
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
