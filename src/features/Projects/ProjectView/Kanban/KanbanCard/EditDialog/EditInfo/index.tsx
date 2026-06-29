'use client';

import type { OpenStickerPriority } from '@/features/Projects/ProjectView/Kanban/KanbanSticker/KanbanStickerMenuPriority';
import type { OpenStickerUserAssignee } from '@/features/Projects/ProjectView/Kanban/KanbanSticker/KanbanStickerMenuUserAssign';
import { EditInfoCardColor } from './EditInfoCardColor';
import { EditInfoDueDate } from './EditInfoDueDate';
import { EditInfoExecutor } from './EditInfoExecutor';
import { EditInfoHistory } from './EditInfoHistory';
import { EditInfoLabels } from './EditInfoLabels';
import { EditInfoPriority } from './EditInfoPriority';
import { EditInfoStatic } from './EditInfoStatic';

export function EditInfo({
  onOpenStickerPriority,
  onOpenStickerUserAssignee,
}: {
  onOpenStickerPriority?: OpenStickerPriority;
  onOpenStickerUserAssignee?: OpenStickerUserAssignee;
}) {
  return (
    <div className="flex flex-col gap-4">
      <EditInfoCardColor />
      <EditInfoPriority onOpenStickerPriority={onOpenStickerPriority} />
      <EditInfoDueDate />
      <EditInfoExecutor onOpenStickerUserAssignee={onOpenStickerUserAssignee} />
      <EditInfoLabels />
      <EditInfoStatic />
      <EditInfoHistory />
    </div>
  );
}
