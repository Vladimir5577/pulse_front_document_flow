'use client';

import { type KeyboardEvent, useState } from 'react';
import { Button, Modal } from '@heroui/react';
import {
  actionLabels, defaultControls, gameActions, isBinding, keyLabel, mouseActions,
  type GameAction, type MouseAction, type TetrisControls,
} from './tetrisControls';
import styles from './TetrisControls.module.css';

export function TetrisControlSettings({ controls, onChange, onClose }: {
  controls: TetrisControls;
  onChange: (controls: TetrisControls) => void;
  onClose: () => void;
}) {
  const [recording, setRecording] = useState<GameAction | null>(null);
  const [feedback, setFeedback] = useState('');

  function assign(event: KeyboardEvent<HTMLButtonElement>, action: GameAction) {
    if (recording !== action || event.key === 'Tab' || event.key === 'Escape'
      || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;
    const code = event.code;
    if (!isBinding(code)) {
      setFeedback('Выберите букву, цифру, стрелку, Enter или пробел.');
      return;
    }
    const existing = gameActions.find(key => key !== action && controls.keys[key].includes(code));
    if (existing) {
      setFeedback(`Клавиша ${keyLabel(code)} уже назначена на действие «${actionLabels[existing]}».`);
      return;
    }
    onChange({ ...controls, keys: { ...controls.keys, [action]: [code] } });
    setRecording(null);
    setFeedback(`Назначена клавиша ${keyLabel(code)}.`);
  }

  return (
    <Modal.Backdrop isOpen onOpenChange={open => { if (!open) onClose(); }}>
      <Modal.Container placement="center">
        <Modal.Dialog className={styles.dialog}>
          <Modal.Header><Modal.Heading>Управление Тетрисом</Modal.Heading></Modal.Header>
          <Modal.Body className={styles.settingsBody}>
            <fieldset className={styles.settingsGroup}>
              <legend>Клавиатура</legend>
              {gameActions.map(action => (
                <div className={styles.settingRow} key={action}>
                  <span>{actionLabels[action]}</span>
                  <button type="button" className={styles.binding} data-recording={recording === action || undefined}
                    aria-label={recording === action ? `Нажмите клавишу для действия «${actionLabels[action]}»`
                      : `Назначить клавишу: ${actionLabels[action]}`}
                    onClick={() => { setFeedback(''); setRecording(action); }}
                    onBlur={() => setRecording(null)}
                    onKeyDown={event => assign(event, action)}>
                    {recording === action ? 'Нажмите клавишу' : controls.keys[action].map(keyLabel).join(' / ')}
                  </button>
                </div>
              ))}
              <span className={styles.feedback} role="status">{feedback}</span>
            </fieldset>
            <fieldset className={styles.settingsGroup}>
              <legend>Мышь</legend>
              {(['leftClick', 'rightClick'] as const).map((button, index) => (
                <label className={styles.settingRow} key={button}>
                  <span>{index === 0 ? 'Левая кнопка' : 'Правая кнопка'}</span>
                  <select value={controls[button]} onChange={event => onChange({ ...controls, [button]: event.target.value as MouseAction })}>
                    {mouseActions.map(action => <option key={action} value={action}>{action === 'none' ? 'Без действия' : actionLabels[action]}</option>)}
                  </select>
                </label>
              ))}
              <label className={styles.pointerSetting}>
                <input type="checkbox" checked={controls.followPointer} onChange={event => onChange({ ...controls, followPointer: event.target.checked })} />
                Вести фигуру указателем
              </label>
            </fieldset>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onPress={() => {
              onChange(defaultControls);
              setRecording(null);
              setFeedback('Настройки восстановлены.');
            }}>Сбросить настройки</Button>
            <Button onPress={onClose}>Готово</Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
