'use client';

import { TALENT_BY_ID, TALENTS } from './catalogData';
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
  const remainingTalentsCount = Math.max(0, TALENTS.length - save.chosenTalents.length);
  const nextOfferCount = Math.min(3, Math.max(1, remainingTalentsCount));
  const nextOfferAccusative =
    nextOfferCount === 1 ? '1 карту' : `${nextOfferCount} карты`;
  const nextOfferGenitive =
    nextOfferCount === 1 ? 'последней карты' : `${nextOfferCount} карт`;
  const canBuyOffer =
    !allTalentsOwned &&
    !hasPendingOffer &&
    save.totalTalentPoints >= save.newTalentsPrice;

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
                Очки талантов: <strong style={{ color: '#4ade80' }}>{save.totalTalentPoints}</strong>
              </span>
              <span className={styles.menuStatPill}>
                Уровень талантов: <strong style={{ color: '#f3f5f8' }}>{save.talentLevel}</strong>
              </span>
              <span className={styles.menuStatPill}>
                Прочность камней: <strong style={{ color: '#fda4af' }}>{stats.rockHp.toFixed(1)} HP</strong>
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
              <div style={{ fontSize: '0.88rem', fontWeight: 650, color: '#f3f5f8' }}>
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
                      <div style={{ fontSize: '1rem', fontWeight: 800, color: '#ffffff' }}>
                        {talent.ruName}
                      </div>
                      <p className={styles.panelSubtext} style={{ fontSize: '0.82rem' }}>
                        {talent.ruDesc}
                      </p>
                      <span
                        className={styles.primaryActionBtn}
                        style={{ padding: '0.45rem 0.9rem', fontSize: '0.82rem', marginTop: 'auto' }}
                      >
                        Выбрать карту
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className={styles.panelHeaderRow}>
              <span className={styles.panelSubtext}>
                Следующий выбор из {nextOfferGenitive} стоит <strong>{save.newTalentsPrice}</strong> очк. талантов.
                После выбора новой карты прочность обычных камней увеличится на +2 HP.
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
                      <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#f8fafc' }}>
                        {talent.ruName}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#cbd5e1', lineHeight: 1.38 }}>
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
