export type HelpTreeNode = {
  id: string;
  title: string;
  topicId?: string;
  children?: HelpTreeNode[];
};

export const DOCUMENTS_FLOW_HELP_TREE: HelpTreeNode[] = [
  {
    id: 'getting-started',
    title: 'Начало работы',
    children: [
      {
        id: 'overview',
        title: 'Обзор документооборота',
        topicId: 'overview',
      },
    ],
  },
  {
    id: 'create',
    title: 'Создание документа',
    children: [
      {
        id: 'create-document',
        title: 'Новый документ',
        topicId: 'create-document',
      },
    ],
  },
  {
    id: 'incoming',
    title: 'Входящие документы',
    children: [
      {
        id: 'incoming-documents',
        title: 'Работа с входящими',
        topicId: 'incoming-documents',
      },
    ],
  },
  {
    id: 'outgoing',
    title: 'Исходящие документы',
    children: [
      {
        id: 'outgoing-documents',
        title: 'Работа с исходящими',
        topicId: 'outgoing-documents',
      },
    ],
  },
];

export const DEFAULT_HELP_TOPIC_ID = 'create-document';

export function findHelpTopicId(nodes: HelpTreeNode[], id: string): string | null {
  for (const node of nodes) {
    if (node.topicId === id) return id;
    if (node.children) {
      const found = findHelpTopicId(node.children, id);
      if (found) return found;
    }
  }
  return null;
}

export function collectHelpTreeKeys(nodes: HelpTreeNode[]): string[] {
  const keys: string[] = [];
  const walk = (items: HelpTreeNode[]) => {
    for (const item of items) {
      if (item.children && item.children.length > 0) {
        keys.push(item.id);
        walk(item.children);
      }
    }
  };
  walk(nodes);
  return keys;
}

export function findTreeNodeIdByTopicId(
  nodes: HelpTreeNode[],
  topicId: string,
): string | null {
  for (const node of nodes) {
    if (node.topicId === topicId) return node.id;
    if (node.children) {
      const found = findTreeNodeIdByTopicId(node.children, topicId);
      if (found) return found;
    }
  }
  return null;
}
