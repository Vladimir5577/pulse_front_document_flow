'use client';

import { Button, Modal } from '@heroui/react';
import { useRouter } from 'next/navigation';

const OPTIONS = [
  {
    href: '/purchases/quick',
    title: 'Быстрая заявка',
    description:
      'Заявки на расходные материалы и небольшие покупки из предопределённого списка. Сумма заявки не должна превышать 10 000 рублей.',
  },
  {
    href: '/purchases/new',
    title: 'Обычная заявка',
    description: 'Любая покупка, требуемая для вашей работы.',
  },
] as const;

export function PurchaseCreateChoiceModal({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className="max-w-lg">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Создать заявку</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-2">
            {OPTIONS.map((option) => (
              <Button
                key={option.href}
                fullWidth
                variant="outline"
                className="h-auto justify-start px-3 py-3"
                onPress={() => router.push(option.href)}
              >
                <span className="flex min-w-0 flex-col items-start gap-1 text-left">
                  <span className="font-medium">{option.title}</span>
                  <span className="text-muted text-sm font-normal whitespace-normal">
                    {option.description}
                  </span>
                </span>
              </Button>
            ))}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
