'use client';

import { Printer } from '@gravity-ui/icons';
import { Button, Disclosure, Label, Modal, TextArea, TextField } from '@heroui/react';
import { useEffect, useRef, useState } from 'react';

import type { PurchaseCategory, PurchaseDetail } from '@/types/features/purchases';

import { PurchaseMemoDownloadButton } from '../components/PurchaseMemoDownloadButton';
import { buildPurchaseMemoHtmlForDetail } from '../utils/printPurchaseMemo';

type PurchaseMemoModalProps = {
  detail: PurchaseDetail;
  categories: PurchaseCategory[];
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

export function PurchaseMemoModal({
  detail,
  categories,
  isOpen,
  onOpenChange,
}: PurchaseMemoModalProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [addressee, setAddressee] = useState(
    'Генеральному директору\nГУП ДНР «ДОНСНАБКОМПЛЕКТ»\nШиряеву И.В.',
  );
  const [sender, setSender] = useState(
    'начальника отдела ____________\nГУП ДНР «ДОНСНАБКОМПЛЕКТ»\n______________',
  );
  const [signature, setSignature] = useState(
    'начальник отдела ____________\nГУП ДНР «ДОНСНАБКОМПЛЕКТ»\n______________',
  );
  const [html, setHtml] = useState('');
  const [fieldsExpanded, setFieldsExpanded] = useState(true);

  useEffect(() => {
    if (isOpen) {
      return;
    }
    setHtml('');
    setFieldsExpanded(true);
  }, [isOpen]);

  const canBuild =
    addressee.trim() !== '' && sender.trim() !== '' && signature.trim() !== '';

  const build = () => {
    setHtml(buildPurchaseMemoHtmlForDetail(detail, categories, {
      addressee: addressee.trim(),
      sender: sender.trim(),
      signature: signature.trim(),
    }));
    setFieldsExpanded(false);
  };

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className={html ? 'max-w-4xl' : 'max-w-lg'}>
          <Modal.CloseTrigger />
          <Modal.Header className="flex-row items-start gap-2 pr-10">
            <div className="min-w-0 flex-1">
              <Modal.Heading>Служебная записка</Modal.Heading>
              <p className="text-muted mt-1 text-xs">
                Служебная записка направляется генеральному директору от начальника отдела.
                Пожалуйста, заполните поля и нажмите Сформировать, распечатайте служебную записку, подпишите у начальника отдела и прикрепите фото к заявке (Файлы&nbsp;→&nbsp;Загрузить файл).
              </p>
            </div>
            {html ? (
              <div className="flex shrink-0 items-center gap-1">
                <PurchaseMemoDownloadButton html={html} purchaseId={detail.id} withLabel />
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
            ) : null}
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-4">
            <Disclosure isExpanded={fieldsExpanded} onExpandedChange={setFieldsExpanded}>
              <Disclosure.Heading>
                <Button slot="trigger" size="sm" variant="ghost" className="w-full justify-between px-0">
                  Реквизиты
                  <Disclosure.Indicator />
                </Button>
              </Disclosure.Heading>
              <Disclosure.Content>
                <Disclosure.Body className="flex flex-col gap-4 pt-2">
                  <TextField>
                    <Label>Кому</Label>
                    <TextArea
                      rows={3}
                      value={addressee}
                      onChange={(event) => setAddressee(event.target.value)}
                      placeholder={'Генеральному директору\nГУП ДНР «ДОНСНАБКОМПЛЕКТ»\nШиряеву И.В.'}
                    />
                  </TextField>
                  <TextField>
                    <Label>От кого</Label>
                    <TextArea
                      rows={3}
                      value={sender}
                      onChange={(event) => setSender(event.target.value)}
                      placeholder={'начальника отдела ____________\nГУП ДНР «ДОНСНАБКОМПЛЕКТ»\n______________'}
                    />
                  </TextField>
                  <TextField>
                    <Label>Подпись</Label>
                    <TextArea
                      rows={3}
                      value={signature}
                      onChange={(event) => setSignature(event.target.value)}
                      placeholder={'начальник отдела ____________\nГУП ДНР «ДОНСНАБКОМПЛЕКТ»\n______________'}
                    />
                  </TextField>
                </Disclosure.Body>
              </Disclosure.Content>
            </Disclosure>
            <div className="flex justify-end">
              <Button size="sm" variant="primary" isDisabled={!canBuild} onPress={build}>
                Сформировать
              </Button>
            </div>
            {html ? (
              <iframe
                ref={frameRef}
                title="Служебная записка"
                srcDoc={html}
                className="h-[75vh] w-full rounded-md bg-white"
              />
            ) : null}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
