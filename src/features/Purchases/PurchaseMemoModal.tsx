'use client';

import { Printer } from '@gravity-ui/icons';
import { Button, Modal } from '@heroui/react';
import { useRef } from 'react';

import { PurchaseMemoDownloadButton } from './PurchaseMemoDownloadButton';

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
            <div className="flex shrink-0 items-center gap-1">
              <PurchaseMemoDownloadButton html={html} purchaseId={purchaseId} withLabel />
              <Button
                className="ml-2 text-foreground"
                size="sm"
                variant="outline"
                onPress={() => frameRef.current?.contentWindow?.print()}
              >
                <Printer className="size-4" />
                Распечатать
              </Button>
            </div>
          </Modal.Header>
          <Modal.Body>
            {/* sandbox без allow-scripts (FE-34): srcdoc иначе наследует origin
                портала и держится на одном escapeHtml; allow-same-origin нужен
                для contentWindow.print(), allow-modals — для диалога печати. */}
            <iframe
              ref={frameRef}
              title="Служебная записка"
              srcDoc={html}
              sandbox="allow-same-origin allow-modals"
              className="h-[75vh] w-full rounded-md bg-white"
            />
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
