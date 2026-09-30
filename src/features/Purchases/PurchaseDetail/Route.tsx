'use client';

import { Chip } from '@heroui/react';
import { Widget } from '@heroui-pro/react';

import { formatDateTimeHumanized } from '@/lib/utils';
import type { PurchaseDetail } from '@/types/features/purchases';

import { PURCHASE_CONTRACT_REVIEW_CHOICES, PURCHASE_FILE_TYPE_CHOICES } from '../constants';
import { visiblePurchaseStages } from '../utils/utils';

interface RouteProps {
  detail: PurchaseDetail;
}

export function Route({ detail }: RouteProps) {
  const stages = visiblePurchaseStages(detail.stages);
  if (stages.length === 0) {
    return null;
  }

  return (
    <Widget className="w-full">
      <Widget.Header className="flex h-auto flex-row items-center justify-between py-3">
        <Widget.Title>Маршрут{detail.route.name ? `: ${detail.route.name}` : ''}</Widget.Title>
      </Widget.Header>
      <Widget.Content className="space-y-4">
        {/* Этап, внутри — его задачи: подписи одного этапа параллельны, и
            вложенность показывает это вместо совпадающих номеров у строк */}
        <ol className="space-y-2">
          {stages.map((stage) => (
            <li
              key={stage.id}
              className={`rounded-lg border p-2 text-sm ${stage.isActive ? 'border-accent' : ''} ${
                stage.status.value === 'SKIPPED' ? 'opacity-60' : ''
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-muted w-6 shrink-0 text-xs tabular-nums">{stage.position}</span>
                <span className="font-medium">{stage.title}</span>
                <Chip
                  size="sm"
                  color={
                    stage.status.value === 'COMPLETED'
                      ? 'success'
                      : stage.isActive
                        ? 'accent'
                        : 'default'
                  }
                  variant="primary"
                  className={stage.status.value === 'COMPLETED' || stage.isActive ? 'text-white' : ''}
                >
                  {stage.isActive ? 'Сейчас здесь' : stage.status.label}
                </Chip>
                {/* Людей ещё не выбрали: этап без задач иначе читается как провал */}
                {stage.awaitingAssignment && stage.candidateRole ? (
                  <span className="text-muted text-xs">
                    назначает разбирающий, из: {stage.candidateRole.label}
                  </span>
                ) : null}
              </div>

              {stage.tasks.length > 0 ? (
                <ul className="mt-2 space-y-1 border-t pt-2 pl-6">
                  {stage.tasks.map((task) => {
                    const decided = task.decision.value !== 'PENDING';
                    const approved = task.decision.value === 'APPROVED';

                    return (
                      <li key={task.id} className="flex flex-wrap items-center gap-2">
                        <span className={task.isActive ? 'font-medium' : ''}>{task.title}</span>
                        {/* Кого ждали: у ролевой задачи человек не назван — подпишет любой носитель */}
                        {task.approverUser ? (
                          <span className="text-muted text-xs">{task.approverUser.name}</span>
                        ) : null}
                        <Chip
                          size="sm"
                          color={approved ? 'success' : task.decision.value === 'REJECTED' ? 'danger' : 'default'}
                          variant="primary"
                          className={decided ? 'text-white' : ''}
                        >
                          {task.decision.label}
                        </Chip>
                        {/* Задачу не закрыть без вложения этого типа */}
                        {task.requiresFileType ? (
                          <span className="text-muted text-xs">
                            нужен документ:{' '}
                            {PURCHASE_FILE_TYPE_CHOICES.find(
                              (choice) => choice.value === task.requiresFileType,
                            )?.label ?? task.requiresFileType}
                          </span>
                        ) : null}
                        {task.contractReview ? (
                          <span className="text-muted text-xs">
                            {PURCHASE_CONTRACT_REVIEW_CHOICES.find(
                              (choice) => choice.value === task.contractReview,
                            )?.label ?? task.contractReview}
                          </span>
                        ) : null}
                        {/* Кто фактически нажал — у ролевой задачи это единственный след */}
                        {task.decidedBy ? (
                          <span className="text-muted ml-auto text-xs">
                            {task.decidedBy.name}
                            {task.decidedAt ? `, ${formatDateTimeHumanized(task.decidedAt)}` : ''}
                          </span>
                        ) : null}
                        {task.comment ? (
                          <p className="text-muted w-full text-xs">{task.comment}</p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </li>
          ))}
        </ol>
      </Widget.Content>
    </Widget>
  );
}
