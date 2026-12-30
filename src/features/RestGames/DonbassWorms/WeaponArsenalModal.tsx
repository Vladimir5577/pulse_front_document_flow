'use client';

import { Button } from '@heroui/react';
import { Xmark } from '@gravity-ui/icons';
import type { WeaponCategory, WeaponId } from './types';
import { INFINITE_AMMO, WEAPON_CATALOG } from './weapons';
import styles from './DonbassWorms.module.css';

export interface WeaponArsenalModalProps {
  isOpen: boolean;
  selectedWeaponId: WeaponId;
  grenadeFuseSec: number;
  ammo: Record<WeaponId, number>;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onChangeFuse: (seconds: number) => void;
  onClose: () => void;
}

const CATEGORY_ORDER: ReadonlyArray<{ id: WeaponCategory; title: string }> = [
  { id: 'ballistic', title: 'Ракеты и артиллерия' },
  { id: 'grenade', title: 'Гранаты и бомбы' },
  { id: 'firearm', title: 'Стрелковое' },
  { id: 'melee', title: 'Ближний бой' },
  { id: 'special', title: 'Спецсредства и авиация' },
  { id: 'utility', title: 'Инструменты и передвижение' },
];

export function WeaponArsenalModal({
  isOpen,
  selectedWeaponId,
  grenadeFuseSec,
  ammo,
  onSelectWeapon,
  onChangeFuse,
  onClose,
}: WeaponArsenalModalProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <div className={styles.arsenalBackdrop} role="dialog" aria-modal="true" aria-label="Арсенал оружия" onClick={onClose}>
      <div className={styles.arsenalModal} onClick={(event) => event.stopPropagation()}>
        <div className={styles.cardHeader}>
          <div>
            <h2 className={styles.cardTitle}>Арсенал IT-отряда (22 единицы)</h2>
            <p className={styles.cardHint}>Выберите оружие кликом. Escape, ПКМ или Tab закрывают меню.</p>
          </div>
          <div className={styles.buttonGroup}>
            <span className={styles.cardHint}>Таймер гранаты:</span>
            {[1, 2, 3, 4, 5].map((fuseSeconds) => (
              <button
                key={fuseSeconds}
                type="button"
                className={`${styles.fuseButton} ${grenadeFuseSec === fuseSeconds ? styles.fuseButtonActive : ''}`}
                onClick={() => onChangeFuse(fuseSeconds)}
              >
                {fuseSeconds}с
              </button>
            ))}
            <Button size="sm" variant="ghost" onPress={onClose}>
              <Xmark aria-hidden />
              Закрыть
            </Button>
          </div>
        </div>

        {CATEGORY_ORDER.map((category) => {
          const weapons = WEAPON_CATALOG.filter((weapon) => weapon.category === category.id);
          return (
            <div key={category.id} className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>{category.title}</span>
              <div className={styles.arsenalGrid}>
                {weapons.map((weapon) => {
                  const ammoCount = ammo[weapon.id] ?? 0;
                  const isDisabled = ammoCount === 0;
                  const isSelected = weapon.id === selectedWeaponId;
                  return (
                    <button
                      key={weapon.id}
                      type="button"
                      disabled={isDisabled}
                      className={`${styles.arsenalItem} ${isSelected ? styles.arsenalItemSelected : ''}`}
                      onClick={() => {
                        onSelectWeapon(weapon.id);
                        onClose();
                      }}
                    >
                      <div className={styles.arsenalItemTop}>
                        <span>
                          {weapon.iconGlyph} {weapon.name}
                        </span>
                        <span className={styles.arsenalAmmo}>
                          {ammoCount === INFINITE_AMMO ? '∞' : `×${ammoCount}`}
                        </span>
                      </div>
                      <span className={styles.arsenalDesc}>{weapon.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
