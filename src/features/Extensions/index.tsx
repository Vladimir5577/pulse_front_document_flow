'use client';

import { Card } from '@heroui/react';

import { GanttExtensionToggle } from './GanttExtensionToggle';

export default function Extensions() {
  return (
    <main className="box-border flex w-full justify-center px-4 py-6 sm:px-6 sm:py-10">
      <Card className="settings-panel glass-panel w-full max-w-xl shrink-0 rounded-xl border border-separator shadow-sm">
        <Card.Header className="flex flex-col items-start gap-1 border-b border-separator px-6 py-4">
          <Card.Title className="text-lg font-semibold">Расширения</Card.Title>
          <Card.Description className="text-muted text-sm">
            Дополнительные модули портала. Включённые расширения появляются в соответствующих разделах.
          </Card.Description>
        </Card.Header>
        <Card.Content className="px-6 py-5">
          <ul className="flex flex-col gap-4">
            <li className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">Диаграмма Ганта</p>
                <p className="text-muted mt-1 text-sm">
                  Вкладка «Гант» на странице проекта для планирования задач по срокам.
                </p>
              </div>
              <GanttExtensionToggle />
            </li>
          </ul>
        </Card.Content>
      </Card>
    </main>
  );
}
