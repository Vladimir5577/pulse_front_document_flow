import type { ReactNode } from 'react';

import { CreateDocumentTopicContent } from './topics/CreateDocumentTopicContent';
import { OverviewTopicContent } from './topics/OverviewTopicContent';

const TOPIC_CONTENT: Record<string, () => ReactNode> = {
  overview: () => <OverviewTopicContent />,
  'create-document': () => <CreateDocumentTopicContent />,
};

export function HelpTopicPanel({ topicId }: { topicId: string }) {
  const render = TOPIC_CONTENT[topicId];
  if (!render) {
    return (
      <p className="text-muted text-sm">Тема справки не найдена. Выберите раздел в дереве слева.</p>
    );
  }
  return render();
}
