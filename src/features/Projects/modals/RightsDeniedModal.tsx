'use client';

import { Button, Modal } from '@heroui/react';

interface RightsDeniedModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RightsDeniedModal({ isOpen, onOpenChange }: RightsDeniedModalProps) {
  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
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
            <Button variant="primary" onPress={() => onOpenChange(false)}>
              Понятно
            </Button>
          </div>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
