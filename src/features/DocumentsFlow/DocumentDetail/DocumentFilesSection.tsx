'use client';

import { Widget } from '@heroui-pro/react';

export function DocumentFilesSection() {
  return (
    <Widget className="w-full">
      <Widget.Header>
        <Widget.Title>Файлы</Widget.Title>
      </Widget.Header>
      <Widget.Content className="!overflow-visible">
        <p className="text-muted text-sm">К документу не прикреплены файлы</p>
      </Widget.Content>
    </Widget>
  );
}
