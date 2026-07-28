'use client';

import { Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Input, Label, TextField } from '@heroui/react';

import type { InventoryRoom, InventoryWarehouse } from '@/types/features/inventory';

import {
  createEmptyLineDraft,
  isSideFilled,
  isValidQuantity,
  type DocumentLineDraft,
} from './documentDraft';
import type { DocumentFormConfig } from './documentFormConfig';
import { DocumentSideFields } from './DocumentSideFields';
import { NomenclaturePicker } from './NomenclaturePicker';

type DocumentLinesEditorProps = {
  lines: DocumentLineDraft[];
  config: DocumentFormConfig;
  warehouses: InventoryWarehouse[];
  rooms: InventoryRoom[];
  disabled?: boolean;
  onChange: (lines: DocumentLineDraft[]) => void;
};

/** Ошибки строки для подсветки перед отправкой (null — строка валидна). */
export function validateLineDraft(
  line: DocumentLineDraft,
  config: DocumentFormConfig,
): string | null {
  if (!line.nomenclature) {
    return 'Выберите номенклатуру';
  }
  if (config.consumableOnly && !line.nomenclature.is_consumable) {
    return 'Для расхода подходит только номенклатура с признаком «расходник»';
  }
  if (!isValidQuantity(line.quantity)) {
    return 'Количество должно быть числом больше нуля';
  }
  if (config.hasFromSide && !isSideFilled(line.from)) {
    return 'Заполните сторону «Откуда»';
  }
  if (config.hasToSide && !isSideFilled(line.to)) {
    return 'Заполните сторону «Куда»';
  }

  return null;
}

/** Таблица строк мастера создания — общая часть всех типов документов. */
export function DocumentLinesEditor({
  lines,
  config,
  warehouses,
  rooms,
  disabled = false,
  onChange,
}: DocumentLinesEditorProps) {
  const updateLine = (key: string, patch: Partial<DocumentLineDraft>) => {
    onChange(
      lines.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    );
  };

  const removeLine = (key: string) => {
    onChange(lines.filter((line) => line.key !== key));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <Label>Строки документа</Label>
        <Button
          size="sm"
          variant="secondary"
          isDisabled={disabled}
          onPress={() => onChange([...lines, createEmptyLineDraft()])}
        >
          <Plus className="size-4" />
          Добавить строку
        </Button>
      </div>

      {lines.length === 0 ? (
        <p className="text-muted text-sm">
          Строк пока нет — добавьте хотя бы одну позицию номенклатуры.
        </p>
      ) : null}

      {lines.map((line, index) => (
        <div
          key={line.key}
          className="border-border flex flex-col gap-3 rounded-xl border p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted text-xs font-semibold uppercase tracking-wide">
              Строка {index + 1}
            </span>
            <Button
              isIconOnly
              aria-label={`Удалить строку ${index + 1}`}
              isDisabled={disabled}
              size="sm"
              variant="ghost"
              onPress={() => removeLine(line.key)}
            >
              <TrashBin className="text-danger size-4" />
            </Button>
          </div>

          <NomenclaturePicker
            consumableOnly={config.consumableOnly}
            disabled={disabled}
            selected={line.nomenclature}
            onSelect={(nomenclature) => updateLine(line.key, { nomenclature })}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField className="w-full" name={`${line.key}-quantity`}>
              <Label>Количество{line.nomenclature ? `, ${line.nomenclature.unit.label}` : ''}</Label>
              <Input
                aria-label="Количество"
                inputMode="decimal"
                disabled={disabled}
                placeholder="Например, 5 или 0.5"
                value={line.quantity}
                variant="secondary"
                onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
              />
            </TextField>

            {config.hasReceiptFields ? (
              <TextField className="w-full" name={`${line.key}-price`}>
                <Label>Цена (необязательно)</Label>
                <Input
                  aria-label="Цена"
                  inputMode="decimal"
                  disabled={disabled}
                  placeholder="Например, 199.90"
                  value={line.price}
                  variant="secondary"
                  onChange={(event) => updateLine(line.key, { price: event.target.value })}
                />
              </TextField>
            ) : null}
          </div>

          {config.hasFromSide ? (
            <DocumentSideFields
              disabled={disabled}
              rooms={rooms}
              title="Откуда"
              value={line.from}
              warehouses={warehouses}
              onChange={(from) => updateLine(line.key, { from })}
            />
          ) : null}

          {config.hasToSide ? (
            <DocumentSideFields
              disabled={disabled}
              rooms={rooms}
              title="Куда"
              value={line.to}
              warehouses={warehouses}
              onChange={(to) => updateLine(line.key, { to })}
            />
          ) : null}

          <TextField className="w-full" name={`${line.key}-note`}>
            <Label>Примечание к строке (необязательно)</Label>
            <Input
              aria-label="Примечание к строке"
              disabled={disabled}
              value={line.note}
              variant="secondary"
              onChange={(event) => updateLine(line.key, { note: event.target.value })}
            />
          </TextField>
        </div>
      ))}
    </div>
  );
}
