'use client';

import { TALENT_BY_ID, TALENTS } from './catalogData';
import { getEligibleTalents } from './formulas';
import { GameSprite } from './GameSprite';
import type { DerivedStats, GameSaveData, TalentId } from './types';
import styles from './KeepOnMiningGame.module.css';

interface TalentsViewProps {
  save: GameSaveData;
  stats: DerivedStats;
  onUnlockTalentOffer: () => void;
  onChooseTalent: (talentId: TalentId) => void;
}

export function TalentsView({
  save,
  stats,
  onUnlockTalentOffer,
  onChooseTalent,
}: TalentsViewProps) {
  const allTalentsOwned = save.chosenTalents.length >= TALENTS.length;
  const hasPendingOffer = save.pendingTalentOffer.length > 0;
  const eligibleTalents = getEligibleTalents(save);
  const eligibleTalentsCount = eligibleTalents.length;
  const nextOfferCount = Math.min(3, Math.max(1, eligibleTalentsCount));
  const nextOfferAccusative =
    nextOfferCount === 1 ? '1 карту' : `${nextOfferCount} карты`;
  const nextOfferGenitive =
    nextOfferCount === 1 ? 'последней доступной карты' : `${nextOfferCount} карт`;
  const canBuyOffer =
    !allTalentsOwned &&
    !hasPendingOffer &&
    eligibleTalentsCount > 0 &&
    save.totalTalentPoints >= save.newTalentsPrice;
  const hasTalentRockHpPenaltyOnNextChoice = save.talentLevel >= 3;

  return (
    <div className={styles.tabScrollArea}>
      <div className={styles.sectionInner}>
        <section className={styles.panelCard}>
          <div className={styles.panelHeaderRow}>
            <div>
              <h2 className={styles.panelTitle}>Карты талантов ({save.chosenTalents.length} / {TALENTS.length})</h2>
              <p className={styles.panelSubtext}>
                Повышайте уровень в шахте, получайте очки талантов и открывайте мощные пассивные эффекты.
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className={styles.menuStatPill}>
                Очки талантов: <strong style={{ color: 'var(--success)' }}>{save.totalTalentPoints}</strong>
              </span>
              <span className={styles.menuStatPill}>
                Уровень талантов: <strong style={{ color: 'var(--foreground)' }}>{save.talentLevel}</strong>
              </span>
              <span className={styles.menuStatPill}>
                Прочность камней: <strong style={{ color: 'var(--danger-soft-foreground)' }}>{stats.rockHp.toFixed(1)} HP</strong>
              </span>
            </div>
          </div>

          {allTalentsOwned ? (
            <div className={styles.skillCostRow}>
              <span className={styles.costOk}>Все 20 карт талантов собраны!</span>
              <span className={styles.costOk}>20 / 20</span>
            </div>
          ) : hasPendingOffer ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ fontSize: 'var(--text-sm)', fontWeight: 'var(--font-weight-semibold)', color: 'var(--foreground)' }}>
                {save.pendingTalentOffer.length === 1
                  ? 'Последняя доступная карта таланта:'
                  : `Выберите 1 из ${save.pendingTalentOffer.length} карт таланта:`}
              </div>
              <div className={styles.talentOfferGrid}>
                {save.pendingTalentOffer.map((talentId) => {
                  const talent = TALENT_BY_ID[talentId];
                  if (!talent) {
                    return null;
                  }
                  return (
                    <button
                      key={talent.id}
                      type="button"
                      className={styles.talentOfferCard}
                      style={{ borderColor: talent.accentColor }}
                      onClick={() => onChooseTalent(talent.id)}
                    >
                      <GameSprite spriteKey={talent.sprite} size={64} alt={talent.ruName} />
                      <div style={{ fontSize: 'var(--text-base)', fontWeight: 'var(--font-weight-extrabold)' }}>
                        {talent.ruName}
                      </div>
                      <p className={styles.panelSubtext} style={{ fontSize: 'calc((var(--text-xs) + var(--text-sm)) / 2)' }}>
                        {talent.ruDesc}
                      </p>
                      <span
                        className={styles.primaryActionBtn}
                        style={{ padding: '0.45rem 0.9rem', fontSize: 'calc((var(--text-xs) + var(--text-sm)) / 2)', marginTop: 'auto' }}
                      >
                        Выбрать карту
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : eligibleTalentsCount === 0 ? (
            <div className={styles.panelHeaderRow}>
              <span className={styles.panelSubtext}>
                Сейчас нет доступных карт талантов. Откройте Пассивную Шахту или выберите базовые таланты-условия, чтобы разблокировать оставшиеся карты.
              </span>
              <button
                type="button"
                className={styles.goldActionBtn}
                disabled
              >
                Нет доступных карт
              </button>
            </div>
          ) : (
            <div className={styles.panelHeaderRow}>
              <span className={styles.panelSubtext}>
                Следующий выбор из {nextOfferGenitive} стоит <strong>{save.newTalentsPrice}</strong> очк. талантов.{' '}
                {hasTalentRockHpPenaltyOnNextChoice
                  ? 'После 3-го уровня талантов выбор новой карты увеличивает базовую прочность обычных камней на +1.25 HP.'
                  : 'На уровнях талантов 1–3 штрафа нет: выбор карты не увеличит прочность обычных камней.'}
              </span>
              <button
                type="button"
                className={styles.goldActionBtn}
                disabled={!canBuyOffer}
                onClick={onUnlockTalentOffer}
              >
                Открыть {nextOfferAccusative} ({save.newTalentsPrice} очк.)
              </button>
            </div>
          )}
        </section>

        <section className={styles.panelCard}>
          <h3 className={styles.panelTitle}>Активные таланты</h3>
          {save.chosenTalents.length === 0 ? (
            <p className={styles.panelSubtext}>
              Пока нет открытых талантов. Добейтесь 2 уровня во время добычи, чтобы получить первое очко таланта.
            </p>
          ) : (
            <div className={styles.talentOwnedGrid}>
              {save.chosenTalents.map((talentId) => {
                const talent = TALENT_BY_ID[talentId];
                if (!talent) {
                  return null;
                }
                return (
                  <div
                    key={talent.id}
                    className={styles.talentOwnedCard}
                    style={{ borderColor: `${talent.accentColor}66` }}
                  >
                    <GameSprite spriteKey={talent.sprite} size={44} alt={talent.ruName} />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.22rem' }}>
                      <div style={{ fontSize: 'var(--text-sm)', fontWeight: 'var(--font-weight-extrabold)', color: 'var(--foreground)' }}>
                        {talent.ruName}
                      </div>
                      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--ag-ink-secondary)', lineHeight: 1.38 }}>
                        {talent.ruDesc}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
