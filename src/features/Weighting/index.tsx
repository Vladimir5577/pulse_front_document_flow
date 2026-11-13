import {
  ChartColumn,
  ChevronRight,
  Database,
  Gear,
  Key,
  ListCheck,
  ScalesBalanced,
  Terminal,
} from '@gravity-ui/icons';
import { Card, Chip } from '@heroui/react';
import Link from 'next/link';

import {
  WEIGHING_SECTIONS,
  WEIGHING_STATUS_COLOR,
  WEIGHING_STATUS_LABEL,
  type WeighingSection,
} from './constants';
import { WEIGHING_DICTIONARIES } from './Dictionaries/dictionarySchema';
import { WeightingSectionNav } from './WeightingSectionNav';

const SECTION_ICONS: Record<string, typeof ScalesBalanced> = {
  '/weighing/operator': Terminal,
  '/weighing/journal': ListCheck,
  '/weighing/passes': Key,
  '/weighing/dictionaries': Database,
  '/weighing/reports': ChartColumn,
  '/weighing/settings': Gear,
};

const NEXT_STEPS = [
  'Этап 6: расширять каталог отчётов — агрегаты по грузам, контрагентам и перевозчикам, талоны, СП-формы.',
  'Сверить бланки ТТН и ТОРГ-12 с эталонными PDF легаси, добавить недостающие обязательные реквизиты.',
  'Добавить журналы аудита и КФХ по образцу журнала рейсов.',
  'Подключить реальные RTSP/Hikvision-камеры вместо эмулятора Station Agent.',
  'ETL легаси-БД, когда появится read-only доступ, и RBAC UI для групп весовой.',
] as const;

function SectionCard({ section }: { section: WeighingSection }) {
  const Icon = SECTION_ICONS[section.href] ?? ScalesBalanced;

  return (
    <Card className="border border-separator transition-colors hover:border-accent/40">
      <Card.Header className="flex flex-row items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="bg-accent-soft text-accent flex size-10 shrink-0 items-center justify-center rounded-xl">
            <Icon className="size-5" />
          </span>
          <div className="space-y-1">
            <Card.Title className="text-base">{section.label}</Card.Title>
            <Card.Description className="text-xs">{section.description}</Card.Description>
          </div>
        </div>
        <Chip color={WEIGHING_STATUS_COLOR[section.status]} size="sm" variant="soft">
          {WEIGHING_STATUS_LABEL[section.status]}
        </Chip>
      </Card.Header>
      <Card.Footer>
        <Link
          className="text-accent inline-flex items-center gap-1 text-sm font-medium hover:underline"
          href={section.href}
        >
          Открыть
          <ChevronRight className="size-3.5" />
        </Link>
      </Card.Footer>
    </Card>
  );
}

export default function WeightingOverview() {
  const demoMode = process.env.NEXT_PUBLIC_WEIGHING_DEMO === '1';
  const sections = WEIGHING_SECTIONS.filter((section) => !section.exact);

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-3">
        <WeightingSectionNav />
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Весовая</h1>
          <Chip color="accent" size="sm" variant="soft">
            Каркас 0.1
          </Chip>
          <Chip size="sm" variant="secondary">
            Этап 1
          </Chip>
          {demoMode ? (
            <Chip color="warning" size="sm" variant="soft">
              Демо-данные
            </Chip>
          ) : null}
        </div>
        <p className="text-muted max-w-3xl text-sm">
          Перевод АСУ весовой (WeightingApp 1.3) в кроссплатформенный веб-сервис: пульт оператора,
          журналы, отчёты, справочники и управление постами. Легаси-система продолжает работать
          параллельно до подтверждения паритета.
        </p>
      </header>

      <Card className="border-accent/30 bg-accent-soft/40 border">
        <Card.Content className="grid gap-4 sm:grid-cols-[1.4fr_1fr] sm:items-center">
          <div className="space-y-2">
            <p className="text-sm font-semibold">Что происходит сейчас</p>
            <p className="text-muted text-sm">
              Этапы 1–5 закрыты: справочники, пульт с живым весом, журнал рейсов и пропусков работают
              через
              <code className="bg-default mx-1 rounded px-1 py-0.5 text-xs">go_weighing_service</code>
              и PostgreSQL. Этап 6 начат: серверный каталог отчётов, журнал взвешиваний (HTML/XLSX),
              карточка ТС, ТТН и ТОРГ-12 с сохранением реквизитов на рейсе.
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div className="bg-background rounded-xl border border-separator p-3">
              <dt className="text-muted text-xs">Справочников в каталоге</dt>
              <dd className="text-xl font-semibold">{WEIGHING_DICTIONARIES.length}</dd>
            </div>
            <div className="bg-background rounded-xl border border-separator p-3">
              <dt className="text-muted text-xs">Целевая БД</dt>
              <dd className="text-xl font-semibold">PostgreSQL</dd>
            </div>
          </dl>
        </Card.Content>
      </Card>

      <section aria-labelledby="weighing-sections" className="space-y-3">
        <h2 className="text-lg font-semibold" id="weighing-sections">
          Разделы
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {sections.map((section) => (
            <SectionCard key={section.href} section={section} />
          ))}
        </div>
      </section>

      <section aria-labelledby="weighing-next-steps" className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card className="border border-separator">
          <Card.Header>
            <Card.Title className="text-base">Ближайшие шаги</Card.Title>
            <Card.Description>
              Порядок соответствует плану миграции; после каждого этапа — сверка с легаси.
            </Card.Description>
          </Card.Header>
          <Card.Content>
            <ol className="space-y-3">
              {NEXT_STEPS.map((step, index) => (
                <li key={step} className="flex items-start gap-3 text-sm">
                  <span className="bg-default text-muted flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                    {index + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </Card.Content>
        </Card>

        <Card className="border border-separator">
          <Card.Header>
            <Card.Title className="text-base">Ограничения текущей итерации</Card.Title>
          </Card.Header>
          <Card.Content className="text-muted space-y-2 text-sm">
            <p>
              Бланки формируются нативно на Go и печатаются из браузера (HTML → PDF), без серверного
              FastReport: часть реквизитов ТТН и ТОРГ-12 упрощена.
            </p>
            <p>
              Фотографии в карточку ТС встраиваются из локального хранилища сервиса; архив и реальные
              камеры появятся на этапе 9.
            </p>
            <p>
              Журналы аудита и КФХ, настройки постов и RBAC-матрица ещё не перенесены в UI.
            </p>
          </Card.Content>
        </Card>
      </section>
    </main>
  );
}
