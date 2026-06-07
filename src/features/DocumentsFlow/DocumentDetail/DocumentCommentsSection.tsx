'use client';

import { Button, Label, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';

export function DocumentCommentsSection() {
  return (
    <Widget className="w-full">
      <Widget.Header>
        <Widget.Title>Комментарии</Widget.Title>
      </Widget.Header>
      <Widget.Content className="flex flex-col gap-4 !overflow-visible">
        <TextField className="w-full" name="document-comment">
          <Label className="sr-only">Комментарий</Label>
          <TextArea
            disabled
            placeholder="Напишите комментарий..."
            rows={4}
            variant="secondary"
          />
        </TextField>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <Button isDisabled size="sm" variant="outline">
              Выбрать файлы
            </Button>
            <span className="text-muted text-xs">до 25 МБ на файл</span>
          </div>
          <Button isDisabled variant="primary">
            Отправить
          </Button>
        </div>
        <p className="text-muted text-sm">Комментариев пока нет</p>
      </Widget.Content>
    </Widget>
  );
}
