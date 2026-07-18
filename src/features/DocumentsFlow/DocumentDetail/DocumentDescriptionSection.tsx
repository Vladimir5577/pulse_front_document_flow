'use client';

import { Widget } from '@heroui-pro/react';

type DocumentDescriptionSectionProps = {
  description?: string | null;
};

export function DocumentDescriptionSection({ description }: DocumentDescriptionSectionProps) {
  if (!description?.trim()) return null;

  return (
    <Widget className="w-full">
      <Widget.Header>
        <Widget.Title>Описание</Widget.Title>
      </Widget.Header>
      <Widget.Content className="!overflow-visible">
        <p className="text-foreground text-sm whitespace-pre-wrap">{description}</p>
      </Widget.Content>
    </Widget>
  );
}
