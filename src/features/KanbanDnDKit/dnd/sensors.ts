import { PointerActivationConstraints, PointerSensor } from '@dnd-kit/dom';

/** Активация drag только после небольшого сдвига — меньше ложных срабатываний по клику. */
export const kanbanPointerSensors = [
  PointerSensor.configure({
    activationConstraints: [new PointerActivationConstraints.Distance({ value: 8 / 3 })],
  }),
];
