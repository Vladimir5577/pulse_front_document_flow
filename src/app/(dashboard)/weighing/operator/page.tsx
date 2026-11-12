import { Chip } from '@heroui/react';

import { OperatorConsole } from '@/features/Weighting/Operator/OperatorConsole';
import { WeightingSectionNav } from '@/features/Weighting/WeightingSectionNav';

export default function WeighingOperatorPage() {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-3">
        <WeightingSectionNav />
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Пульт оператора</h1>
          <Chip color="accent" size="sm" variant="soft">
            MVP
          </Chip>
          <Chip size="sm" variant="secondary">
            первое / второе взвешивание
          </Chip>
        </div>
        <p className="text-muted max-w-3xl text-sm">
          Живой вес приходит от Station Agent, измерение подписывается HMAC и проверяется сервером.
          Первое взвешивание создаёт рейс, второе закрывает его и считает нетто.
        </p>
      </header>

      <OperatorConsole />
    </main>
  );
}
