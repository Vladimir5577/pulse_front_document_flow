'use client';

import { ArrowDownToLine, Printer } from '@gravity-ui/icons';
import { Button, Modal } from '@heroui/react';
import { useRef } from 'react';

import { downloadPurchaseMemo } from './printPurchaseMemo';

type PurchaseMemoModalProps = {
  html: string;
  isOpen: boolean;
  purchaseId: number;
  onOpenChange: (open: boolean) => void;
};

export function PurchaseMemoModal({
  html,
  isOpen,
  purchaseId,
  onOpenChange,
}: PurchaseMemoModalProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className="max-w-4xl">
          <Modal.CloseTrigger />
          <Modal.Header className="flex-row items-center gap-2 pr-10">
            <Modal.Heading className="min-w-0 flex-1">Служебная записка</Modal.Heading>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onPress={() => downloadPurchaseMemo(html, purchaseId)}
              >
                <ArrowDownToLine className="size-4" /> Скачать
              </Button>
              <Button
                size="sm"
                variant="primary"
                onPress={() => frameRef.current?.contentWindow?.print()}
              >
                <Printer className="size-4" /> Печать
              </Button>
            </div>
          </Modal.Header>
          <Modal.Body>
            <iframe
              ref={frameRef}
              title="Служебная записка"
              srcDoc={html}
              className="h-[75vh] w-full rounded-md bg-white"
            />
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
