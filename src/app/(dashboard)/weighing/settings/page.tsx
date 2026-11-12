import { Card, Chip } from '@heroui/react';
import Link from 'next/link';

import { WeightingSectionNav } from '@/features/Weighting/WeightingSectionNav';

const SETTINGS_BLOCKS = [
  { title: 'Посты и платформы', description: 'Весовые, платформы, привязка оборудования' },
  { title: 'Весы и терминалы', description: 'Модель, COM/TCP/Modbus, интервал, множитель' },
  { title: 'СКУД', description: 'Шлагбаумы, светофоры, ИК-датчики, считыватели' },
  { title: 'Видео и распознавание', description: 'Камеры, зоны, режимы распознавания' },
  { title: 'Табло и звук', description: 'Модели табло, интервалы, речевые сообщения' },
  { title: 'Осевые нагрузки', description: 'Интервалы, фильтры, пороги' },
  { title: 'Интеграции', description: '1С, MQTT/НАИС, e-mail, файловый экспорт' },
  { title: 'Пользователи и права', description: 'Группы, теги прав, привязка к постам' },
] as const;

export default function WeighingSettingsPage() {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-3">
        <WeightingSectionNav />
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Настройки</h1>
          <Chip color="warning" size="sm" variant="soft">
            Этап 7
          </Chip>
        </div>
        <p className="text-muted max-w-3xl text-sm">
          Настройки делятся на три уровня: глобальные, на весомую и на платформу. Оборудование
          (COM-порт, адрес Modbus, IP камеры) остаётся на Station Agent, но редактируется и
          применяется из общего веб-интерфейса.
        </p>
      </header>

      <Card className="border border-separator">
        <Card.Content className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium">Управление станциями</p>
            <p className="text-muted text-sm">
              Статус постов, версия агента, диагностика оборудования и команды.
            </p>
          </div>
          <Link
            className="text-accent text-sm font-medium hover:underline"
            href="/weighing/stations"
          >
            Открыть раздел станций
          </Link>
        </Card.Content>
      </Card>

      <section aria-labelledby="settings-blocks" className="space-y-3">
        <h2 className="text-lg font-semibold" id="settings-blocks">
          Блоки настроек
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {SETTINGS_BLOCKS.map((block) => (
            <Card key={block.title} className="border border-separator">
              <Card.Header className="space-y-1">
                <Card.Title className="text-sm">{block.title}</Card.Title>
                <Card.Description className="text-xs">{block.description}</Card.Description>
              </Card.Header>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
