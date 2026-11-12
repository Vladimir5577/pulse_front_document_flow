import { CircleCheck, CircleDashed } from '@gravity-ui/icons';
import { Card, Chip } from '@heroui/react';

import { WeightingSectionNav } from './WeightingSectionNav';

interface WeightingPlaceholderProps {
  title: string;
  description: string;
  /** Что войдёт в раздел по плану. */
  planned: readonly string[];
  /** Этап плана миграции. */
  stage: string;
  children?: React.ReactNode;
}

export function WeightingPlaceholder({
  title,
  description,
  planned,
  stage,
  children,
}: WeightingPlaceholderProps) {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-3">
        <WeightingSectionNav />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <Chip color="warning" size="sm" variant="soft">
            {stage}
          </Chip>
        </div>
        <p className="text-muted max-w-3xl text-sm">{description}</p>
      </header>

      {children}

      <Card className="border border-separator">
        <Card.Header>
          <Card.Title>Что появится в разделе</Card.Title>
          <Card.Description>
            Функциональность переносится из WeightingApp поэтапно; состав уточняется по матрице
            «нужно / не нужно».
          </Card.Description>
        </Card.Header>
        <Card.Content>
          <ul className="grid gap-2 sm:grid-cols-2">
            {planned.map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm">
                <CircleDashed className="text-muted mt-0.5 size-4 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Card.Content>
      </Card>

      <Card className="border border-separator">
        <Card.Content className="flex items-start gap-3">
          <CircleCheck className="text-success mt-0.5 size-5 shrink-0" />
          <div className="space-y-1 text-sm">
            <p className="font-medium">Каркас уже работает</p>
            <p className="text-muted">
              Навигация, разделы и справочники подключены к общей оболочке портала. Бэкенд
              <code className="bg-default mx-1 rounded px-1 py-0.5 text-xs">go_weighing_service</code>
              подключается на следующем этапе; до этого справочники можно смотреть в демо-режиме
              (<code className="bg-default rounded px-1 py-0.5 text-xs">NEXT_PUBLIC_WEIGHING_DEMO=1</code>).
            </p>
          </div>
        </Card.Content>
      </Card>
    </main>
  );
}
