'use client';

import { Button, Modal } from '@heroui/react';
import { WikiText } from '@/components/WikiText';

interface ProjectDescriptionModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  description: string | null;
}

export function ProjectDescriptionModal({
  isOpen,
  onOpenChange,
  description,
}: ProjectDescriptionModalProps) {
  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center">
        <Modal.Dialog className="max-w-lg">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Описание проекта / Инструкции</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            {description ? (
              <p className="text-foreground text-sm whitespace-pre-wrap overflow-hidden">
                <WikiText text={description} />
              </p>
            ) : (
              <p className="text-muted text-sm">Описание не указано.</p>
            )}
          </Modal.Body>
          <div className="flex justify-end py-4">
            <Button variant="primary" onPress={() => onOpenChange(false)}>
              Закрыть
            </Button>
          </div>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
