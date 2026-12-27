'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { Button } from '@heroui/react';
import {
  BookOpen,
  Compass,
  Lock,
  Magnifier,
  Person,
  Persons,
  Star,
  StarFill,
  Xmark,
} from '@gravity-ui/icons';
import { getBiomeSpec } from './biomes';
import {
  CAMPAIGN_ACTS,
  CAMPAIGN_LEVELS,
  getCampaignActLevels,
  getCampaignLevel,
  getMechanicsCatalog,
} from './campaign';
import {
  BASTION_CAMPAIGN_LEVELS,
  BASTION_TITLE,
  type BastionCampaignProgress,
  type MechanicCategory,
} from './types';
import styles from './BastionPanels.module.css';

export type CampaignModalTab = 'map' | 'encyclopedia';

export interface CampaignMapModalProps {
  isOpen: boolean;
  progress: BastionCampaignProgress;
  currentLevel?: number;
  initialTab?: CampaignModalTab;
  isOnlineAvailable?: boolean;
  onClose: () => void;
  onSelectLevel: (level: number, coopOnline: boolean) => void;
}

type EncyclopediaCategoryFilter = 'all' | MechanicCategory;

const CATEGORY_ORDER: readonly MechanicCategory[] = [
  'weapon',
  'fortification',
  'mechanism',
  'bonus',
  'world_rule',
];

const CATEGORY_PLURAL_LABELS: Record<MechanicCategory, string> = {
  weapon: 'Оружие',
  fortification: 'Укрепления',
  mechanism: 'Механизмы',
  bonus: 'Бонусы',
  world_rule: 'Правила мира',
};

const CATEGORY_SINGULAR_LABELS: Record<MechanicCategory, string> = {
  weapon: 'Оружие',
  fortification: 'Укрепление',
  mechanism: 'Механизм',
  bonus: 'Бонус',
  world_rule: 'Правило мира',
};

const CATEGORY_ACCENT_COLORS: Record<MechanicCategory, string> = {
  weapon: '#f97316',
  fortification: '#38bdf8',
  mechanism: '#facc15',
  bonus: '#4ade80',
  world_rule: '#c084fc',
};

function computeTotalStars(starsByLevel: Record<number, number>): number {
  let totalStars = 0;
  for (let level = 1; level <= BASTION_CAMPAIGN_LEVELS; level += 1) {
    const rawStars = starsByLevel[level] ?? 0;
    totalStars += Math.max(0, Math.min(3, Math.floor(rawStars)));
  }
  return totalStars;
}

function resolveActNumberForLevel(level: number): number {
  const clamped = Math.max(1, Math.min(BASTION_CAMPAIGN_LEVELS, Math.floor(level)));
  return Math.ceil(clamped / 10);
}

function buildBiomeSwatchGradient(biomeId: Parameters<typeof getBiomeSpec>[0]): string {
  const biome = getBiomeSpec(biomeId);
  return `linear-gradient(135deg, ${biome.skyTopColor} 0%, ${biome.skyBottomColor} 45%, ${biome.terrainSurfaceColor} 72%, ${biome.terrainSoilColor} 100%)`;
}

export function CampaignMapModal({
  isOpen,
  progress,
  currentLevel,
  initialTab = 'map',
  isOnlineAvailable = true,
  onClose,
  onSelectLevel,
}: CampaignMapModalProps) {
  const titleId = useId();
  const nextRecommendedLevel = Math.min(
    BASTION_CAMPAIGN_LEVELS,
    Math.max(1, progress.completed + 1),
  );
  const highlightedLevel = currentLevel ?? nextRecommendedLevel;
  const [activeTab, setActiveTab] = useState<CampaignModalTab>(initialTab);
  const [selectedActNumber, setSelectedActNumber] = useState<number>(() =>
    resolveActNumberForLevel(highlightedLevel),
  );
  const [isTrainingMode, setIsTrainingMode] = useState(false);
  const [isCoopLaunch, setIsCoopLaunch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<EncyclopediaCategoryFilter>('all');

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setActiveTab(initialTab);
    setSelectedActNumber(resolveActNumberForLevel(highlightedLevel));
  }, [highlightedLevel, initialTab, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const mechanicsCatalog = useMemo(() => getMechanicsCatalog(), []);

  const categoryCounts = useMemo(() => {
    const counts: Record<MechanicCategory, number> = {
      weapon: 0,
      fortification: 0,
      mechanism: 0,
      bonus: 0,
      world_rule: 0,
    };
    for (const entry of mechanicsCatalog) {
      counts[entry.category] += 1;
    }
    return counts;
  }, [mechanicsCatalog]);

  const actStats = useMemo(() => {
    return CAMPAIGN_ACTS.map((act) => {
      const levels = getCampaignActLevels(act.actNumber);
      let completedCount = 0;
      let earnedStars = 0;
      for (const levelSpec of levels) {
        if (levelSpec.level <= progress.completed) {
          completedCount += 1;
        }
        earnedStars += Math.max(0, Math.min(3, Math.floor(progress.stars[levelSpec.level] ?? 0)));
      }
      return {
        actNumber: act.actNumber,
        completedCount,
        earnedStars,
      };
    });
  }, [progress.completed, progress.stars]);

  const selectedAct = CAMPAIGN_ACTS[selectedActNumber - 1] ?? CAMPAIGN_ACTS[0];
  const selectedActLevels = useMemo(
    () => getCampaignActLevels(selectedAct.actNumber),
    [selectedAct.actNumber],
  );
  const totalStars = useMemo(() => computeTotalStars(progress.stars), [progress.stars]);
  const maxSequentialUnlocked = Math.min(BASTION_CAMPAIGN_LEVELS, progress.completed + 1);

  const filteredMechanics = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return mechanicsCatalog.filter((entry) => {
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      const levelSpec = getCampaignLevel(entry.level);
      const actSpec = CAMPAIGN_ACTS[levelSpec.actNumber - 1];
      const searchableText = [
        String(entry.level),
        `ур ${entry.level}`,
        entry.title,
        entry.description,
        levelSpec.title,
        actSpec?.title ?? '',
        CATEGORY_PLURAL_LABELS[entry.category],
      ].join(' ').toLowerCase();
      return searchableText.includes(normalizedQuery);
    });
  }, [categoryFilter, mechanicsCatalog, searchQuery]);

  if (!isOpen) {
    return null;
  }

  const effectiveCoopLaunch = isOnlineAvailable && isCoopLaunch;

  return (
    <div
      className={styles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onClose}
    >
      <div className={styles.modalPanel} onClick={(event) => event.stopPropagation()}>
        <div className={styles.modalHeader}>
          <div className={styles.modalTitleBlock}>
            <span className={styles.modalEyebrow}>{BASTION_TITLE}</span>
            <h2 id={titleId} className={styles.modalTitle}>
              Кампания из 10 актов и энциклопедия механик
            </h2>
          </div>
          <div className={styles.modalHeaderActions}>
            <span className={styles.metricPill}>
              Пройдено: {Math.min(BASTION_CAMPAIGN_LEVELS, progress.completed)} / {BASTION_CAMPAIGN_LEVELS}
            </span>
            <span className={`${styles.metricPill} ${styles.metricPillGold}`}>
              <StarFill aria-hidden width={14} height={14} />
              {totalStars} / {BASTION_CAMPAIGN_LEVELS * 3}
            </span>
            <Button size="sm" variant="secondary" onPress={onClose}>
              <Xmark aria-hidden />
              Закрыть
            </Button>
          </div>
        </div>

        <div className={styles.modalTabsRow}>
          <div className={styles.tabGroup} role="tablist" aria-label="Разделы кампании">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'map'}
              className={`${styles.tabButton} ${activeTab === 'map' ? styles.tabButtonActive : ''}`}
              onClick={() => setActiveTab('map')}
            >
              <Compass aria-hidden width={16} height={16} />
              Карта кампании ({CAMPAIGN_LEVELS.length} уровней)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'encyclopedia'}
              className={`${styles.tabButton} ${activeTab === 'encyclopedia' ? styles.tabButtonActive : ''}`}
              onClick={() => setActiveTab('encyclopedia')}
            >
              <BookOpen aria-hidden width={16} height={16} />
              Энциклопедия механик ({mechanicsCatalog.length})
            </button>
          </div>

          <div className={styles.modalControlsGroup}>
            <div className={styles.segmentControl} role="group" aria-label="Формат запуска уровня">
              <button
                type="button"
                className={`${styles.segmentButton} ${!effectiveCoopLaunch ? styles.segmentButtonActive : ''}`}
                aria-pressed={!effectiveCoopLaunch}
                onClick={() => setIsCoopLaunch(false)}
              >
                <Person aria-hidden width={14} height={14} />
                Соло
              </button>
              <button
                type="button"
                className={`${styles.segmentButton} ${effectiveCoopLaunch ? styles.segmentButtonActive : ''}`}
                aria-pressed={effectiveCoopLaunch}
                disabled={!isOnlineAvailable}
                title={isOnlineAvailable ? 'Создать онлайн-комнату на двоих' : 'Доступно после входа в аккаунт'}
                onClick={() => setIsCoopLaunch(true)}
              >
                <Persons aria-hidden width={14} height={14} />
                Кооп онлайн (2)
              </button>
            </div>

            <label
              className={`${styles.trainingToggle} ${isTrainingMode ? styles.trainingToggleActive : ''}`}
            >
              <input
                type="checkbox"
                className={styles.trainingCheckbox}
                checked={isTrainingMode}
                onChange={(event) => setIsTrainingMode(event.target.checked)}
              />
              Режим тренировки: открыть все уровни
            </label>
          </div>
        </div>

        <div className={styles.modalBody}>
          {activeTab === 'map' ? (
            <>
              <div className={styles.actSelectorGrid} role="tablist" aria-label="Выбор акта кампании">
                {CAMPAIGN_ACTS.map((act, index) => {
                  const stats = actStats[index];
                  const isActiveAct = act.actNumber === selectedAct.actNumber;
                  return (
                    <button
                      key={act.actNumber}
                      type="button"
                      role="tab"
                      aria-selected={isActiveAct}
                      className={`${styles.actButton} ${isActiveAct ? styles.actButtonActive : ''}`}
                      onClick={() => setSelectedActNumber(act.actNumber)}
                    >
                      <span className={styles.actButtonTop}>
                        <span className={styles.actNumberLabel}>Акт {act.actNumber}</span>
                        <span
                          className={styles.actSwatch}
                          style={{ background: buildBiomeSwatchGradient(act.biomeId) }}
                          aria-hidden="true"
                        />
                      </span>
                      <span className={styles.actTitle}>{act.title}</span>
                      <span className={styles.actProgressMeta}>
                        {stats.completedCount}/10 · ★ {stats.earnedStars}/30
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className={styles.actBanner}>
                <div className={styles.actBannerLeft}>
                  <span
                    className={styles.actBannerSwatch}
                    style={{ background: buildBiomeSwatchGradient(selectedAct.biomeId) }}
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className={styles.actBannerTitle}>
                      Акт {selectedAct.actNumber}: {selectedAct.title}
                    </h3>
                    <p className={styles.actBannerSubtitle}>
                      Уровни {selectedAct.levelRange[0]}–{selectedAct.levelRange[1]} · Биом «{getBiomeSpec(selectedAct.biomeId).name}»
                    </p>
                  </div>
                </div>
                <span className={styles.metricPill}>
                  {effectiveCoopLaunch ? 'Запуск в кооп-комнате на 2 игроков' : 'Одиночное прохождение'}
                </span>
              </div>

              <div className={styles.levelGrid}>
                {selectedActLevels.map((levelSpec) => {
                  const isCompleted = levelSpec.level <= progress.completed;
                  const isUnlocked = isTrainingMode || levelSpec.level <= maxSequentialUnlocked;
                  const isCurrent = levelSpec.level === highlightedLevel;
                  const isActBoss = levelSpec.level % 10 === 0;
                  const earnedStars = Math.max(
                    0,
                    Math.min(3, Math.floor(progress.stars[levelSpec.level] ?? 0)),
                  );
                  const categoryAccent = CATEGORY_ACCENT_COLORS[levelSpec.mechanicCategory];

                  return (
                    <button
                      key={levelSpec.level}
                      type="button"
                      disabled={!isUnlocked}
                      className={[
                        styles.levelCard,
                        isCompleted ? styles.levelCardCompleted : '',
                        isCurrent ? styles.levelCardCurrent : '',
                        !isUnlocked ? styles.levelCardLocked : '',
                      ].filter(Boolean).join(' ')}
                      onClick={() => onSelectLevel(levelSpec.level, effectiveCoopLaunch)}
                    >
                      <div className={styles.levelCardHeader}>
                        <div className={styles.levelBadgeRow}>
                          <span className={styles.levelNumberBadge}>Ур. {levelSpec.level}</span>
                          {isActBoss && <span className={styles.bossBadge}>Босс акта</span>}
                          {levelSpec.topology === 'four_bastions' && (
                            <span className={styles.topologyMiniBadge}>4 бастиона</span>
                          )}
                          {levelSpec.level === nextRecommendedLevel && (
                            <span className={styles.nextBadge}>Следующий</span>
                          )}
                        </div>
                        {isUnlocked ? (
                          <span
                            className={styles.starRow}
                            aria-label={`Звёзд: ${earnedStars} из 3`}
                          >
                            {[1, 2, 3].map((starIndex) =>
                              starIndex <= earnedStars ? (
                                <StarFill
                                  key={starIndex}
                                  className={styles.starFilled}
                                  width={14}
                                  height={14}
                                  aria-hidden
                                />
                              ) : (
                                <Star key={starIndex} width={14} height={14} aria-hidden />
                              ),
                            )}
                          </span>
                        ) : (
                          <span className={styles.lockBadge}>
                            <Lock width={13} height={13} aria-hidden />
                            Закрыт
                          </span>
                        )}
                      </div>

                      <h4 className={styles.levelTitle}>{levelSpec.title}</h4>

                      <span className={styles.mechanicBadge}>
                        <span
                          className={styles.categoryDot}
                          style={{ backgroundColor: categoryAccent }}
                          aria-hidden="true"
                        />
                        {CATEGORY_SINGULAR_LABELS[levelSpec.mechanicCategory]}: {levelSpec.mechanicTitle}
                      </span>

                      <p className={styles.levelBriefing}>{levelSpec.briefingText}</p>

                      <div className={styles.levelFooter}>
                        <span>Золото: {levelSpec.startingGold}</span>
                        <span className={styles.levelLaunchCue}>
                          {!isUnlocked
                            ? `Откройте после ур. ${levelSpec.level - 1}`
                            : effectiveCoopLaunch
                              ? 'Кооп-комната →'
                              : isCompleted
                                ? 'Переиграть →'
                                : 'Начать уровень →'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className={styles.encyclopediaToolbar}>
                <div className={styles.searchBarRow}>
                  <div className={styles.searchField}>
                    <Magnifier className={styles.searchIcon} width={16} height={16} aria-hidden />
                    <input
                      type="search"
                      className={styles.searchInput}
                      aria-label="Поиск по энциклопедии механик"
                      placeholder="Поиск по названию, описанию, акту или номеру уровня…"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                    />
                    {searchQuery.length > 0 && (
                      <button
                        type="button"
                        className={styles.searchClearButton}
                        aria-label="Очистить поиск"
                        onClick={() => setSearchQuery('')}
                      >
                        <Xmark width={14} height={14} aria-hidden />
                      </button>
                    )}
                  </div>
                  <span className={styles.resultsCount}>
                    Показано {filteredMechanics.length} из {mechanicsCatalog.length}
                  </span>
                </div>

                <div className={styles.filterRow} role="group" aria-label="Фильтр по категориям механик">
                  <button
                    type="button"
                    className={`${styles.filterChip} ${categoryFilter === 'all' ? styles.filterChipActive : ''}`}
                    aria-pressed={categoryFilter === 'all'}
                    onClick={() => setCategoryFilter('all')}
                  >
                    Все ({mechanicsCatalog.length})
                  </button>
                  {CATEGORY_ORDER.map((category) => (
                    <button
                      key={category}
                      type="button"
                      className={`${styles.filterChip} ${categoryFilter === category ? styles.filterChipActive : ''}`}
                      aria-pressed={categoryFilter === category}
                      onClick={() => setCategoryFilter(category)}
                    >
                      <span
                        className={styles.categoryDot}
                        style={{ backgroundColor: CATEGORY_ACCENT_COLORS[category] }}
                        aria-hidden="true"
                      />
                      {CATEGORY_PLURAL_LABELS[category]} ({categoryCounts[category]})
                    </button>
                  ))}
                </div>
              </div>

              {filteredMechanics.length === 0 ? (
                <div className={styles.emptyState}>
                  <p>По вашему запросу механики не найдены.</p>
                  <Button
                    size="sm"
                    variant="secondary"
                    onPress={() => {
                      setSearchQuery('');
                      setCategoryFilter('all');
                    }}
                  >
                    Сбросить фильтры
                  </Button>
                </div>
              ) : (
                <div className={styles.encyclopediaGrid}>
                  {filteredMechanics.map((entry) => {
                    const levelSpec = getCampaignLevel(entry.level);
                    const actSpec = CAMPAIGN_ACTS[levelSpec.actNumber - 1];
                    const isUnlocked = isTrainingMode || entry.level <= maxSequentialUnlocked;
                    const categoryAccent = CATEGORY_ACCENT_COLORS[entry.category];

                    return (
                      <article
                        key={`${entry.category}-${entry.id}-${entry.level}`}
                        className={`${styles.encyclopediaCard} ${!isUnlocked ? styles.encyclopediaCardLocked : ''}`}
                      >
                        <div className={styles.encyclopediaCardTop}>
                          <div className={styles.encyclopediaMetaRow}>
                            <span className={styles.levelNumberBadge}>Ур. {entry.level}</span>
                            <span className={styles.mechanicBadge}>
                              <span
                                className={styles.categoryDot}
                                style={{ backgroundColor: categoryAccent }}
                                aria-hidden="true"
                              />
                              {CATEGORY_SINGULAR_LABELS[entry.category]}
                            </span>
                          </div>
                          <span className={styles.actProgressMeta}>
                            Акт {levelSpec.actNumber} · {actSpec?.title}
                          </span>
                        </div>

                        <h3 className={styles.encyclopediaTitle}>{entry.title}</h3>
                        <p className={styles.encyclopediaDescription}>{entry.description}</p>

                        <div className={styles.encyclopediaFooter}>
                          {isUnlocked ? (
                            <span className={styles.unlockedStatus}>
                              Открыто · «{levelSpec.title}»
                            </span>
                          ) : (
                            <span className={styles.lockBadge}>
                              <Lock width={12} height={12} aria-hidden />
                              Откроется на уровне {entry.level}
                            </span>
                          )}
                          {isUnlocked && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onPress={() => onSelectLevel(entry.level, effectiveCoopLaunch)}
                            >
                              Испытать ур. {entry.level}
                            </Button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
