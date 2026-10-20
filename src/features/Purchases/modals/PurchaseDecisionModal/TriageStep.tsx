import { Switch } from '@heroui/react';

import type { PurchaseApprover, PurchaseAssignableStage } from '@/types/features/purchases';

/** Разбор: директор отмечает, кто подпишет следующие шаги. */
export function TriageStep({
  isFinalDecision,
  stages,
  assignments,
  isSaving,
  routeName,
  poolFor,
  onToggle,
}: {
  isFinalDecision: boolean;
  stages: PurchaseAssignableStage[];
  assignments: Record<number, number[]>;
  isSaving: boolean;
  routeName: string | null;
  poolFor: (candidateRoleCode: string | null) => PurchaseApprover[];
  onToggle: (stageId: number, userId: number | null) => void;
}) {
  if (isFinalDecision) {
    return (
      <p className="text-muted text-xs">
        Итоговое решение: пакет документов собран и подписан. После
        согласования заявка пойдёт дальше по маршруту.
      </p>
    );
  }

  if (stages.length === 0) {
    return (
      <p className="text-muted text-xs">
        В этом маршруте нет шагов, куда назначают согласантов — заявку
        подпишут только те, кто в нём прописан. Такой шаг добавляется на
        экране маршрутов согласования.
      </p>
    );
  }

  return stages.map((stage, index) => {
    const pool = poolFor(stage.candidateRoleCode);
    const selected = assignments[stage.id] ?? [];
    const singleDeputy = stage.candidateRoleCode === 'PROFILE_DEPUTY';

    return (
      <div key={stage.id} className="max-w-full">
        <h4 className="text-foreground mb-2 text-sm font-semibold">
          {stage.candidateRoleCode === 'PROFILE_DEPUTY'
            ? 'Назначить ответственного за заявку'
            : stage.title}
        </h4>
        {pool.length === 0 ? (
          <p className="text-muted text-xs">
            Отметить некого: носителей нужной роли нет либо единственный
            из них — заявитель. Роли выдаются на экране участников.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {pool.map((approver) => (
              <li key={approver.id}>
                <Switch
                  className="w-full"
                  isSelected={approver.user.id != null && selected.includes(approver.user.id)}
                  isDisabled={isSaving}
                  onChange={() => onToggle(stage.id, approver.user.id)}
                >
                  <Switch.Content className="w-full flex-row items-center gap-3">
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                    <span className="min-w-0">
                      <span className="block text-sm text-foreground">
                        {approver.user.name}
                      </span>
                      {approver.user.position ? (
                        <span className="text-muted block max-w-full text-xs">
                          {approver.user.position}
                        </span>
                      ) : null}
                    </span>
                  </Switch.Content>
                </Switch>
              </li>
            ))}
          </ul>
        )}
        <p className={singleDeputy && selected.length !== 1 ? 'text-danger mt-2 text-xs' : 'text-muted mt-2 text-xs'}>
          {singleDeputy
            ? 'Ответственный за заявку: он утвердит текст договора и подпишет заявку на своём шаге.'
            : selected.length > 0
              ? 'Отмеченные становятся ответственными сразу и подпишут на своём шаге.'
              : 'Без отметки шаг будет пропущен.'}
        </p>
        {index === stages.length - 1 && routeName ? (
          <p className="text-muted mt-2 text-xs">Маршрут: {routeName}</p>
        ) : null}
      </div>
    );
  });
}
