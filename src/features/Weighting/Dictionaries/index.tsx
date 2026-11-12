import { ChevronRight, Database } from '@gravity-ui/icons';
import { Card, Chip } from '@heroui/react';
import Link from 'next/link';

import {
  WEIGHING_DICTIONARIES,
  WEIGHING_DICTIONARY_GROUPS,
} from './dictionarySchema';
import { WeightingSectionNav } from '../WeightingSectionNav';

export default function WeighingDictionariesCatalog() {
  const demoMode = process.env.NEXT_PUBLIC_WEIGHING_DEMO === '1';

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-3">
        <WeightingSectionNav />
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Справочники</h1>
          <Chip color="success" size="sm" variant="soft">
            Работает
          </Chip>
          {demoMode ? (
            <Chip color="warning" size="sm" variant="soft">
              Демо-данные
            </Chip>
          ) : null}
        </div>
        <p className="text-muted max-w-3xl text-sm">
          Единый каталог справочников весовой. Поля и названия повторяют легаси-модель
          <code className="bg-default mx-1 rounded px-1 py-0.5 text-xs">WeightingApp.Data</code>,
          поэтому перенос данных и сверка пройдут без «переименований на глаз».
        </p>
      </header>

      <Card className="border-accent/25 bg-accent-soft/30 border">
        <Card.Content className="flex items-start gap-3">
          <Database className="text-accent mt-0.5 size-5 shrink-0" />
          <p className="text-muted text-sm">
            Сейчас работает универсальный CRUD: поиск, пагинация, создание, правка и мягкое удаление.
            В демо-режиме данные живут в памяти браузера; после подключения сервиса те же экраны
            начнут работать с PostgreSQL без изменений в UI.
          </p>
        </Card.Content>
      </Card>

      {WEIGHING_DICTIONARY_GROUPS.map((group) => {
        const dictionaries = WEIGHING_DICTIONARIES.filter((item) => item.group === group);
        if (dictionaries.length === 0) {
          return null;
        }

        return (
          <section key={group} aria-labelledby={`dictionary-group-${group}`} className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold" id={`dictionary-group-${group}`}>
                {group}
              </h2>
              <Chip size="sm" variant="secondary">
                {dictionaries.length}
              </Chip>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {dictionaries.map((dictionary) => (
                <Link
                  key={dictionary.code}
                  className="group block focus-visible:outline-none"
                  href={`/weighing/dictionaries/${dictionary.code}`}
                >
                  <Card className="h-full border border-separator transition-colors group-hover:border-accent/50 group-focus-visible:border-accent">
                    <Card.Header className="flex flex-row items-start justify-between gap-2">
                      <div className="space-y-1">
                        <Card.Title className="text-base">{dictionary.title}</Card.Title>
                        <Card.Description className="text-xs">
                          {dictionary.description}
                        </Card.Description>
                      </div>
                      <ChevronRight className="text-muted mt-1 size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                    </Card.Header>
                    <Card.Footer className="mt-auto flex flex-wrap items-center gap-2">
                      <Chip size="sm" variant="secondary">
                        {dictionary.fields.filter((field) => !field.formOnly).length} полей
                      </Chip>
                      <code className="text-muted text-[11px]">{dictionary.legacyTable}</code>
                    </Card.Footer>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </main>
  );
}
