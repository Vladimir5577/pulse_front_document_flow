'use client';

import type { Selection } from '@heroui/react';
import { File, Folder } from '@gravity-ui/icons';
import { Widget } from '@heroui-pro/react';
import { FileTree, useFileTree } from '@heroui-pro/react';
import { Collection } from 'react-aria-components/Collection';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';

import { cn } from '@/lib/utils';

import { HelpTopicPanel } from './HelpTopicPanel';
import {
  DEFAULT_HELP_TOPIC_ID,
  DOCUMENTS_FLOW_HELP_TREE,
  findHelpTopicId,
  findTreeNodeIdByTopicId,
  type HelpTreeNode,
} from './helpTree';

function helpNodeIcon(node: HelpTreeNode) {
  if (node.children && node.children.length > 0) {
    return <Folder className="size-4 shrink-0" />;
  }
  return <File className="size-4 shrink-0" />;
}

function renderHelpTreeItem(node: HelpTreeNode) {
  return (
    <FileTree.Item icon={helpNodeIcon(node)} id={node.id} textValue={node.title} title={node.title}>
      {node.children ? <Collection items={node.children}>{renderHelpTreeItem}</Collection> : null}
    </FileTree.Item>
  );
}

export default function DocumentsFlowHelpPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedTopic = searchParams.get('topic');
  const activeTopicId = useMemo(() => {
    if (requestedTopic && findHelpTopicId(DOCUMENTS_FLOW_HELP_TREE, requestedTopic)) {
      return requestedTopic;
    }
    return DEFAULT_HELP_TOPIC_ID;
  }, [requestedTopic]);

  const { expandableKeys } = useFileTree({ items: DOCUMENTS_FLOW_HELP_TREE });
  const [expandedKeys, setExpandedKeys] = useState<Selection>(() => new Set(expandableKeys));

  const selectedTreeId = useMemo(
    () => findTreeNodeIdByTopicId(DOCUMENTS_FLOW_HELP_TREE, activeTopicId) ?? 'create-document',
    [activeTopicId],
  );

  const selectedKeys = useMemo<Selection>(
    () => new Set([selectedTreeId]),
    [selectedTreeId],
  );

  const handleTopicChange = useCallback(
    (topicId: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('topic', topicId);
      router.replace(`/documents-flow/help?${params.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 sm:p-6 lg:flex-row lg:gap-6">
      <aside className="w-full shrink-0 lg:w-72 xl:w-80">
        <Widget className="w-full">
          <Widget.Header>
            <Widget.Title>Темы</Widget.Title>
          </Widget.Header>
          <Widget.Content className="!overflow-visible">
            <FileTree
              aria-label="Темы справки по документообороту"
              className="w-full"
              expandedKeys={expandedKeys}
              items={DOCUMENTS_FLOW_HELP_TREE}
              selectedKeys={selectedKeys}
              selectionMode="single"
              showGuideLines="hover"
              size="sm"
              onExpandedChange={setExpandedKeys}
              onSelectionChange={(keys) => {
                if (keys === 'all' || (keys as Set<string>).size === 0) return;
                const nodeId = [...(keys as Set<string>)][0];
                if (!nodeId) return;

                const findTopic = (nodes: HelpTreeNode[]): string | null => {
                  for (const node of nodes) {
                    if (node.id === nodeId) {
                      return node.topicId ?? null;
                    }
                    if (node.children) {
                      const nested = findTopic(node.children);
                      if (nested) return nested;
                    }
                  }
                  return null;
                };

                const topicId = findTopic(DOCUMENTS_FLOW_HELP_TREE);
                if (topicId) {
                  handleTopicChange(topicId);
                } else {
                  setExpandedKeys((prev) => {
                    const next = prev === 'all' ? new Set<string>() : new Set(prev);
                    if (next.has(nodeId)) next.delete(nodeId);
                    else next.add(nodeId);
                    return next;
                  });
                }
              }}
            >
              {renderHelpTreeItem}
            </FileTree>
          </Widget.Content>
        </Widget>
      </aside>

      <main className="min-w-0 flex-1">
        <Widget className={cn('w-full')}>
          <Widget.Header>
            <Widget.Title>Справка по документообороту</Widget.Title>
          </Widget.Header>
          <Widget.Content>
            <HelpTopicPanel topicId={activeTopicId} />
          </Widget.Content>
        </Widget>
      </main>
    </div>
  );
}
