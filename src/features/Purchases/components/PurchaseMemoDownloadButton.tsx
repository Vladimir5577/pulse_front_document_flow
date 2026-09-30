'use client';

import { ArrowDownToLine } from '@gravity-ui/icons';
import { Button, Dropdown, Label } from '@heroui/react';

import { downloadPurchaseMemo } from '../utils/printPurchaseMemo';

type PurchaseMemoDownloadButtonProps = {
  html: string;
  purchaseId: number;
  withLabel?: boolean;
};

export function PurchaseMemoDownloadButton({
  html,
  purchaseId,
  withLabel = false,
}: PurchaseMemoDownloadButtonProps) {
  return (
    <Dropdown>
      <Button
        size="sm"
        variant={withLabel ? 'outline' : 'secondary'}
        className="text-foreground"
        aria-label="Скачать служебную записку"
      >
        <ArrowDownToLine className="size-4" />
        {withLabel ? 'Скачать' : null}
      </Button>
      <Dropdown.Popover>
        <Dropdown.Menu
          aria-label="Формат файла"
          onAction={(key) => {
            if (key === 'docx' || key === 'xlsx') {
              void downloadPurchaseMemo(html, purchaseId, key);
            }
          }}
        >
          <Dropdown.Item id="docx" textValue="Word">
            <Label>Word (.docx)</Label>
          </Dropdown.Item>
          <Dropdown.Item id="xlsx" textValue="Excel">
            <Label>Excel (.xlsx)</Label>
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
