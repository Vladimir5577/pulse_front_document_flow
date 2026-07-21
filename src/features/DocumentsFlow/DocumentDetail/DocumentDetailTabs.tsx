'use client';

import { Tabs } from '@heroui/react';
import type { ComponentProps, ReactNode } from 'react';
import { useState } from 'react';

import type { DocumentListItemDto } from '@/types/features/documentsFlow';

import { DocumentCommentsSection } from './DocumentCommentsSection';
import { DocumentDescriptionSection } from './DocumentDescriptionSection';
import { DocumentFilesSection } from './DocumentFilesSection';
import { DocumentInfoSection } from './DocumentInfoSection';
import { DocumentParticipantsSection } from './DocumentParticipantsSection';

// Типы секций берём из самих секций, чтобы не расходиться с их пропсами.
type Files = ComponentProps<typeof DocumentFilesSection>['files'];
type Comments = ComponentProps<typeof DocumentCommentsSection>['comments'];
type Participants = ComponentProps<typeof DocumentParticipantsSection>['executors'];

type DocumentDetailTabsProps = {
  doc: DocumentListItemDto;
  direction: 'incoming' | 'outgoing';
  documentId: number;
  files: Files;
  comments: Comments;
  canComment: boolean;
  executors: Participants;
  recipients: Participants;
  canViewHistory: boolean;
  canEditFiles?: boolean;
  /** Доп. блок в начале вкладки «Детали» (статус-бар, баннер публикации). */
  headerSlot?: ReactNode;
};

/** Просмотр документа во всплывающей панели: секции разложены по вкладкам. */
export function DocumentDetailTabs({
  doc,
  direction,
  documentId,
  files,
  comments,
  canComment,
  executors,
  recipients,
  canViewHistory,
  canEditFiles = false,
  headerSlot,
}: DocumentDetailTabsProps) {
  const [selectedTab, setSelectedTab] = useState('details');

  return (
    <Tabs
      className="w-full"
      selectedKey={selectedTab}
      variant="secondary"
      onSelectionChange={(key) => {
        if (key != null) setSelectedTab(String(key));
      }}
    >
      <Tabs.ListContainer>
        <Tabs.List aria-label="Разделы документа" className="bg-transparent">
          <Tabs.Tab id="details" className="text-xs sm:text-sm px-3 sm:px-5">
            Детали
            <Tabs.Indicator />
          </Tabs.Tab>
          <Tabs.Tab id="description" className="text-xs sm:text-sm px-3 sm:px-5">
            Описание
            <Tabs.Indicator />
          </Tabs.Tab>
          <Tabs.Tab id="files" className="text-xs sm:text-sm px-3 sm:px-5">
            Файлы
            <Tabs.Indicator />
          </Tabs.Tab>
          <Tabs.Tab id="comments" className="text-xs sm:text-sm px-3 sm:px-5">
            Комментарии
            <Tabs.Indicator />
          </Tabs.Tab>
          <Tabs.Tab id="participants" className="text-xs sm:text-sm px-3 sm:px-5">
            Участники
            <Tabs.Indicator />
          </Tabs.Tab>
        </Tabs.List>
      </Tabs.ListContainer>

      <Tabs.Panel id="details" className="flex flex-col gap-4 p-1">
        {headerSlot}
        <DocumentInfoSection document={doc} />
      </Tabs.Panel>
      <Tabs.Panel id="description" className="p-1">
        <DocumentDescriptionSection description={doc.description} />
      </Tabs.Panel>
      <Tabs.Panel id="files" className="p-1">
        <DocumentFilesSection
          canEdit={canEditFiles}
          direction={direction}
          documentId={documentId}
          files={files}
        />
      </Tabs.Panel>
      <Tabs.Panel id="comments" className="p-1">
        <DocumentCommentsSection
          canComment={canComment}
          comments={comments}
          direction={direction}
          documentId={documentId}
        />
      </Tabs.Panel>
      <Tabs.Panel id="participants" className="p-1">
        <DocumentParticipantsSection
          canViewHistory={canViewHistory}
          direction={direction}
          documentId={documentId}
          executors={executors}
          recipients={recipients}
        />
      </Tabs.Panel>
    </Tabs>
  );
}
