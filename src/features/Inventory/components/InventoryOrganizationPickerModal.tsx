'use client';

import type { Key } from '@heroui/react';
import { Button, Modal } from '@heroui/react';
import { useMemo, useState } from 'react';

import { useAppSelector } from '@/redux/hooks';

import { buildOrgTree, findOrganizationPath } from '../organizationTree';
import { InventoryOrgTree } from './InventoryOrgTree';

type InventoryOrganizationPickerModalProps = {
  title?: string;
  isOpen: boolean;
  /** Текущее значение, строкой с id; '' — не выбрано. */
  value: string;
  /** Разрешить пункт «— Все —» (для фильтров). */
  allowEmpty?: boolean;
  onApply: (organizationId: string) => void;
  onOpenChange: (open: boolean) => void;
};

/** Выбор одной организации по дереву. Черновик живёт до «Готово». */
export function InventoryOrganizationPickerModal({
  title = 'Выбор организации',
  isOpen,
  value,
  allowEmpty = false,
  onApply,
  onOpenChange,
}: InventoryOrganizationPickerModalProps) {
  const { organizations, organizationsLoading } = useAppSelector((state) => state.inventory);

  const [draft, setDraft] = useState<Key | null>(value || null);

  // Сброс черновика при каждом открытии (паттерн prevState вместо эффекта).
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) setDraft(value || null);
  }

  const items = useMemo(() => buildOrgTree(organizations), [organizations]);

  const draftName = draft ? findOrganizationPath(organizations, String(draft)) : null;

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" className="max-sm:items-stretch max-sm:p-0">
        <Modal.Dialog className="flex h-[80dvh] w-[96vw] max-w-xl flex-col max-sm:h-dvh max-sm:min-h-dvh max-sm:w-screen max-sm:rounded-none">
          <Modal.CloseTrigger />
          <Modal.Header className="shrink-0">
            <Modal.Heading className="pe-8 text-base">{title}</Modal.Heading>
          </Modal.Header>

          <Modal.Body className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
            <InventoryOrgTree
              items={items}
              listClassName="min-h-0 flex-1"
              loading={organizationsLoading}
              selectedOrgKey={draft}
              onSelectedOrgKeyChange={setDraft}
            />
          </Modal.Body>

          <Modal.Footer className="flex shrink-0 flex-col items-stretch gap-3">
            <p className="text-muted truncate text-xs">
              Выбрано: <span className="text-foreground">{draftName ?? 'ничего'}</span>
            </p>
            <div className="flex justify-end gap-2">
              {allowEmpty ? (
                <Button
                  variant="tertiary"
                  onPress={() => {
                    onApply('');
                    onOpenChange(false);
                  }}
                >
                  Сбросить
                </Button>
              ) : null}
              <Button variant="tertiary" onPress={() => onOpenChange(false)}>
                Отмена
              </Button>
              <Button
                variant="primary"
                isDisabled={!draft}
                onPress={() => {
                  onApply(draft ? String(draft) : '');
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
