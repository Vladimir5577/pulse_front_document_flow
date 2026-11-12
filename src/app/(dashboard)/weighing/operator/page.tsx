import { WeightingPlaceholder } from '@/features/Weighting/Placeholder';
import { LiveWeightCard } from '@/features/Weighting/Agent/LiveWeightCard';

export default function WeighingOperatorPage() {
  return (
    <WeightingPlaceholder
      description="Рабочее место оператора весовой: живой вес, карточка рейса, камеры и управление шлагбаумами. Раздел требует Station Agent — он читает весы и оборудование, а браузер получает поток по локальному WebSocket."
      planned={[
        'Поток веса от терминала (500 мс) со статусом стабильности и связи',
        'Первое и второе взвешивание, поточный режим',
        'Поиск открытого рейса по пропуску и подстановка прошлого рейса',
        'Обязательные поля и валидация из настроек поста',
        'Ручной вес и нулевой вес — только с отдельными правами',
        'Фото с камер, распознавание номера, табло и речь',
        'Управление шлагбаумами/светофорами и ИК-датчиками',
      ]}
      stage="Этапы 3–4"
      title="Пульт оператора"
    >
      <LiveWeightCard />
    </WeightingPlaceholder>
  );
}
