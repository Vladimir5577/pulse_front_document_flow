'use client';

import { Button, Modal, SearchField, Spinner } from '@heroui/react';
import { useEffect, useMemo, useState } from 'react';

import { cn } from '@/lib/utils';
import { formatDate } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { ensureInventoryUpdOptions } from '@/redux/inventory/inventoryThunk';
import type { InventoryUpd } from '@/types/features/inventory';

type InventoryUpdPickerModalProps = {
  isOpen: boolean;
  /** Текущий выбранный документ, строкой с id; '' — не выбран. */
  value: string;
  onApply: (updId: string, upd: InventoryUpd | null) => void;
  onOpenChange: (open: boolean) => void;
};

/**
 * Выбор документа поступления.
 *
 * Список не сужается по организации позиции намеренно. Правило обратное привычному:
 * годится документ той организации, в поддерево которой позиция входит, то есть её
 * собственной или любой вышестоящей. Фильтр `organization_id` на бэкенде отбирает
 * организацию с потомками — противоположное направление. Пока дерево двухуровневое,
 * это в худшем случае лишние строки в списке; неподходящий документ отсечёт сервер
 * понятной ошибкой. Понадобится сужение — добавим отдельный параметр.
 */
export function InventoryUpdPickerModal({
  isOpen,
  value,
  onApply,
  onOpenChange,
}: InventoryUpdPickerModalProps) {
  const dispatch = useAppDispatch();
  const { updOptions, updOptionsLoading } = useAppSelector((state) => state.inventory);

  const [draftId, setDraftId] = useState(value);
  const [search, setSearch] = useState('');

  // Сброс черновика при каждом открытии (паттерн prevState вместо эффекта).
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setDraftId(value);
      setSearch('');
    }
  }

  useEffect(() => {
    if (!isOpen) return;
    void dispatch(ensureInventoryUpdOptions());
  }, [dispatch, isOpen]);

  const displayed = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return updOptions;

    return updOptions.filter((upd) =>
      `${upd.number} ${upd.supplier ?? ''}`.toLowerCase().includes(query),
    );
  }, [search, updOptions]);

  const draft = updOptions.find((upd) => String(upd.id) === draftId) ?? null;

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" className="max-sm:items-stretch max-sm:p-0">
        <Modal.Dialog className="flex h-[80dvh] w-[96vw] max-w-xl flex-col max-sm:h-dvh max-sm:w-screen max-sm:rounded-none">
          <Modal.CloseTrigger />
          <Modal.Header className="shrink-0">
            <Modal.Heading className="pe-8 text-base">Документ поступления</Modal.Heading>
          </Modal.Header>

          <Modal.Body className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
            <SearchField
              aria-label="Поиск документа"
              className="shrink-0"
              value={search}
              onChange={setSearch}
            >
              <SearchField.Group className="w-full">
                <SearchField.SearchIcon />
                <SearchField.Input placeholder="Номер документа или поставщик" />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>

            <div className="border-border flex min-h-0 flex-1 flex-col overflow-y-auto rounded-xl border p-1">
              {updOptionsLoading && updOptions.length === 0 ? (
                <div className="flex flex-1 items-center justify-center">
                  <Spinner size="lg" color="accent" />
                </div>
              ) : displayed.length === 0 ? (
                <p className="text-muted px-2 py-4 text-sm">
                  {search.trim()
                    ? 'Документы не найдены'
                    : 'Документов пока нет — заведите их в разделе «Документы (УПД)».'}
                </p>
              ) : (
                <ul className="flex flex-col gap-0.5">
                  {displayed.map((upd) => {
                    const isSelected = String(upd.id) === draftId;
                    return (
                      <li key={upd.id}>
                        <button
                          type="button"
                          className={cn(
                            'flex w-full cursor-pointer flex-col items-start rounded-lg px-2 py-1.5 text-left',
                            isSelected ? 'bg-accent/15' : 'hover:bg-default/20',
                          )}
                          onClick={() => setDraftId(String(upd.id))}
                        >
                          <span
                            className={cn(
                              'text-sm',
                              isSelected ? 'text-accent font-medium' : 'text-foreground',
                            )}
                          >
                            №{upd.number} от {formatDate(upd.date)}
                          </span>
                          <span className="text-muted text-xs">
                            {upd.supplier ?? 'поставщик не указан'}
                            {' · '}
                            {upd.organization.path ?? upd.organization.name}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Modal.Body>

          <Modal.Footer className="flex shrink-0 flex-col items-stretch gap-3">
            <p className="text-muted truncate text-xs">
              Выбран: <span className="text-foreground">{draft ? draft.label : 'ничего'}</span>
            </p>
            <div className="flex justify-end gap-2">
              <Button
                variant="tertiary"
                onPress={() => {
                  onApply('', null);
                  onOpenChange(false);
                }}
              >
                Без документа
              </Button>
              <Button variant="tertiary" onPress={() => onOpenChange(false)}>
                Отмена
              </Button>
              <Button
                variant="primary"
                isDisabled={!draftId}
                onPress={() => {
                  onApply(draftId, draft);
                  onOpenChange(false);
                }}
              >
                Готово
              </Button>
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
