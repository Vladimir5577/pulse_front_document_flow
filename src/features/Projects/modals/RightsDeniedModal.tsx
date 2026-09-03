'use client';

import { Button, Modal } from '@heroui/react';
import { useEffect, useState } from 'react';

let setOpen: ((open: boolean) => void) | null = null;

export function showRightsDeniedModal(isOpen = true): void {
  setOpen?.(isOpen);
}

export function RightsDeniedModal() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    setOpen = setIsOpen;
    return () => {
      if (setOpen === setIsOpen) setOpen = null;
    };
  }, []);

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={setIsOpen}>
      <Modal.Container placement="center">
        <Modal.Dialog className="max-w-sm">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Ограничение доступа</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <p className="text-sm">Недостаточно прав для выполнения действия.</p>
          </Modal.Body>
          <div className="flex justify-end py-4">
            <Button variant="primary" onPress={() => setIsOpen(false)}>
              Понятно
            </Button>
          </div>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
