'use client';

import { Check, ChevronDown } from '@gravity-ui/icons';
import { Button, Input, Label, Modal, TextField } from '@heroui/react';
import { useMemo, useState } from 'react';

import { cn } from '@/lib/utils';

import type { DictionaryOption } from './reportsApi';

interface MultiSelectProps {
  label: string;
  options: DictionaryOption[];
  values: number[];
  onChange: (next: number[]) => void;
}

export function MultiSelect({ label, options, values, onChange }: MultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const selected = useMemo(() => new Set(values), [values]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) {
      return options;
    }
    return options.filter((option) => option.name.toLowerCase().includes(term));
  }, [options, search]);

  const toggle = (id: number) => {
    if (selected.has(id)) {
      onChange(values.filter((value) => value !== id));
      return;
    }
    onChange([...values, id]);
  };

  const caption = (() => {
    if (values.length === 0) {
      return 'Все';
    }
    if (values.length === 1) {
      const option = options.find((item) => item.id === values[0]);
      return option?.name ?? '1 выбрано';
    }
    return `${values.length} выбрано`;
  })();

  return (
    <>
      <div className="flex flex-col gap-1">
        <span className="text-muted text-xs">{label}</span>
        <Button
          className="w-full justify-between"
          size="sm"
          variant="secondary"
          onPress={() => setOpen(true)}
        >
          <span className="truncate">{caption}</span>
          <ChevronDown className="size-4 shrink-0" />
        </Button>
      </div>

      <Modal
        isOpen={open}
        onOpenChange={(next) => {
          if (!next) {
            setOpen(false);
          }
        }}
      >
        <Modal.Backdrop>
          <Modal.Container>
            <Modal.Dialog className="sm:max-w-md">
              <Modal.CloseTrigger />
              <Modal.Header>
                <Modal.Heading>{label}</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <TextField className="mb-3 w-full">
                  <Label>Поиск</Label>
                  <Input
                    fullWidth
                    placeholder="Начните вводить название"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </TextField>

                <div className="max-h-[45vh] space-y-1 overflow-y-auto pr-1">
                  {visible.length === 0 ? (
                    <p className="text-muted py-4 text-sm">Ничего не найдено.</p>
                  ) : (
                    visible.map((option) => {
                      const active = selected.has(option.id);
                      return (
                        <button
                          key={option.id}
                          className={cn(
                            'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors',
                            active ? 'bg-accent-soft text-accent' : 'hover:bg-default',
                          )}
                          type="button"
                          onClick={() => toggle(option.id)}
                        >
                          <span
                            className={cn(
                              'flex size-4 shrink-0 items-center justify-center rounded border',
                              active
                                ? 'border-accent bg-accent text-accent-foreground'
                                : 'border-separator',
                            )}
                          >
                            {active ? <Check className="size-3" /> : null}
                          </span>
                          <span className="truncate">{option.name}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              </Modal.Body>
              <Modal.Footer>
                <Button variant="tertiary" onPress={() => onChange([])}>
                  Сбросить
                </Button>
                <Button onPress={() => setOpen(false)}>Готово</Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </>
  );
}
