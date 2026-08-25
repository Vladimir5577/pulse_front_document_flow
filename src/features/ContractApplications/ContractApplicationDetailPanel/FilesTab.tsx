'use client';

import { Tabs } from '@heroui/react';

import type { ContractApplicationFile } from '@/types/features/contractApplications';

import { ContractApplicationFiles } from '../components/ContractApplicationFiles';

type FilesTabProps = {
  files: ContractApplicationFile[];
};

export function FilesTab({ files }: FilesTabProps) {
  return (
    <Tabs.Panel
      id="files"
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-3 pb-4"
    >
      <ContractApplicationFiles files={files} />
    </Tabs.Panel>
  );
}
