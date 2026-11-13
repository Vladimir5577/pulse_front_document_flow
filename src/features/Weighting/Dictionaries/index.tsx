'use client';

import { ChevronRight, Database, Magnifier } from '@gravity-ui/icons';
import { Chip, Input, Label, TextField } from '@heroui/react';
import { EmptyState, ItemCard } from '@heroui-pro/react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { WeightingPage } from '../WeightingPage';
import {
  WEIGHING_DICTIONARIES,
  WEIGHING_DICTIONARY_GROUPS,
} from './dictionarySchema';

function dictionariesCountLabel(count: number): string {
  const n = Math.abs(count) % 100;
  const n1 = n % 10;
  const word =
    n > 10 && n < 20
      ? 'справочников'
      : n1 === 1
        ? 'справочник'
        : n1 >= 2 && n1 <= 4
          ? 'справочника'
          : 'справочников';
  return `${count} ${word}`;
}

export default function WeighingDictionariesCatalog() {
  const demoMode = process.env.NEXT_PUBLIC_WEIGHING_DEMO === '1';
  const [query, setQuery] = useState('');

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return WEIGHING_DICTIONARIES;
    return WEIGHING_DICTIONARIES.filter((dictionary) => {
      const haystack = [
        dictionary.title,
        dictionary.description,
        dictionary.code,
        dictionary.legacyTable,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(text);
    });
  }, [query]);

  const groups = WEIGHING_DICTIONARY_GROUPS.map((group) => ({
    group,
    items: visible.filter((dictionary) => dictionary.group === group),
  })).filter((section) => section.items.length > 0);

  return (
    <WeightingPage
      description="Единый каталог нормативно-справочной информации весовой: транспорт, грузы, контрагенты, склады и системные справочники."
      eyebrow="Данные"
      icon={<Database className="size-5" />}
      title="Справочники"
      actions={
        <>
          <Chip size="sm" variant="secondary">
            {dictionariesCountLabel(WEIGHING_DICTIONARIES.length)}
          </Chip>
          {demoMode ? (
            <Chip color="warning" size="sm" variant="soft">
              Демо-данные
            </Chip>
          ) : null}
        </>
      }
    >
      <section className="border-separator/60 bg-surface rounded-xl border p-3">
        <div className="flex flex-wrap items-center gap-2">
          <TextField className="min-w-0 flex-1 sm:w-72 sm:flex-none">
            <Label className="sr-only">Поиск справочника</Label>
            <Input
              fullWidth
              placeholder="Название, код или таблица"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </TextField>
          <span className="text-muted flex items-center gap-1.5 text-xs">
            <Magnifier className="size-3.5" />
            {query.trim()
              ? `Найдено: ${visible.length}`
              : 'Поиск по названию и легаси-таблице'}
          </span>
        </div>
      </section>

      {groups.length === 0 ? (
        <EmptyState className="py-12">
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <Database className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Справочник не найден</EmptyState.Title>
            <EmptyState.Description>
              По запросу «{query.trim()}» ничего нет. Попробуйте код или название таблицы.
            </EmptyState.Description>
          </EmptyState.Header>
          <EmptyState.Content>
            <button
              className="text-accent text-sm font-medium hover:underline"
              type="button"
              onClick={() => setQuery('')}
            >
              Сбросить поиск
            </button>
          </EmptyState.Content>
        </EmptyState>
      ) : (
        groups.map(({ group, items }) => (
          <section key={group} aria-labelledby={`dictionary-group-${group}`} className="space-y-2">
            <h2
              className="text-muted px-1 text-xs font-medium tracking-wide uppercase"
              id={`dictionary-group-${group}`}
            >
              {group} · {items.length}
            </h2>

            <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
              {items.map((dictionary) => (
                <li key={dictionary.code} className="min-w-0">
                  <ItemCard
                    className="relative min-w-0 transition-colors has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-accent hover:bg-surface-tertiary"
                    variant="secondary"
                  >
                    <ItemCard.Icon>
                      <Database />
                    </ItemCard.Icon>
                    <ItemCard.Content className="min-w-0">
                      <ItemCard.Title className="max-w-full">
                        <Link
                          className="min-w-0 truncate after:absolute after:inset-0 after:rounded-2xl"
                          href={`/weighing/dictionaries/${dictionary.code}`}
                        >
                          {dictionary.title}
                        </Link>
                      </ItemCard.Title>
                      <ItemCard.Description className="max-w-full">
                        <span className="block truncate">{dictionary.description}</span>
                        <span className="text-muted mt-0.5 block text-[11px]">
                          {dictionary.fields.filter((field) => !field.formOnly).length} полей ·{' '}
                          <code>{dictionary.legacyTable}</code>
                        </span>
                      </ItemCard.Description>
                    </ItemCard.Content>
                    <ItemCard.Action className="relative z-10">
                      <ChevronRight className="text-muted size-4" />
                    </ItemCard.Action>
                  </ItemCard>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </WeightingPage>
  );
}
