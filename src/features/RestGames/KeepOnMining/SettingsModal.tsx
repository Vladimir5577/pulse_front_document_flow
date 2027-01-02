'use client';

import { useEffect, useState } from 'react';
import type { GameSettings } from './types';
import styles from './KeepOnMiningGame.module.css';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetSave: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  onUpdateSettings,
  onResetSave,
  onClose,
}: SettingsModalProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);

  useEffect(() => {
    const closeModalOnEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', closeModalOnEscapeKey);
    return () => {
      window.removeEventListener('keydown', closeModalOnEscapeKey);
    };
  }, [onClose]);

  return (
    <div
      className={styles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label="Настройки игры"
      onClick={onClose}
    >
      <div
        className={styles.modalPanel}
        style={{ width: 'min(480px, 100%)' }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.panelHeaderRow}>
          <h2 className={styles.panelTitle}>Настройки</h2>
          <button type="button" className={styles.secondaryBtn} onClick={onClose}>
            Закрыть
          </button>
        </div>

        <label className={styles.settingRow}>
          <span>Громкость эффектов ({Math.round(settings.sfxVolume * 100)}%)</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.sfxVolume * 100)}
            onChange={(event) =>
              onUpdateSettings({ sfxVolume: Number(event.target.value) / 100 })
            }
          />
        </label>

        <label className={styles.settingRow}>
          <span>Громкость музыки ({Math.round(settings.musicVolume * 100)}%)</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.musicVolume * 100)}
            onChange={(event) =>
              onUpdateSettings({ musicVolume: Number(event.target.value) / 100 })
            }
          />
        </label>

        <label className={styles.settingRow} style={{ cursor: 'pointer' }}>
          <span>Отключить весь звук</span>
          <input
            type="checkbox"
            checked={settings.isMuted}
            onChange={(event) => onUpdateSettings({ isMuted: event.target.checked })}
          />
        </label>

        <label className={styles.settingRow} style={{ cursor: 'pointer' }}>
          <span>Показывать цифры урона</span>
          <input
            type="checkbox"
            checked={settings.showDamageNumbers}
            onChange={(event) =>
              onUpdateSettings({ showDamageNumbers: event.target.checked })
            }
          />
        </label>

        <label className={styles.settingRow} style={{ cursor: 'pointer' }}>
          <span>Тряска экрана при ударах и взрывах</span>
          <input
            type="checkbox"
            checked={settings.screenShakeEnabled}
            onChange={(event) =>
              onUpdateSettings({ screenShakeEnabled: event.target.checked })
            }
          />
        </label>

        <div
          style={{
            marginTop: '0.35rem',
            paddingTop: '0.85rem',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem',
          }}
        >
          {confirmingReset ? (
            <>
              <p className={styles.panelSubtext} style={{ color: 'var(--danger-soft-foreground)' }}>
                Все слитки, улучшения, кирки, таланты и артефакты будут удалены безвозвратно.
              </p>
              <div className={styles.summaryActions}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setConfirmingReset(false)}
                >
                  Отмена
                </button>
                <button
                  type="button"
                  className={styles.dangerBtn}
                  onClick={() => {
                    onResetSave();
                    setConfirmingReset(false);
                    onClose();
                  }}
                >
                  Удалить сохранение
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              className={styles.dangerBtn}
              onClick={() => setConfirmingReset(true)}
            >
              Сбросить весь прогресс
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
