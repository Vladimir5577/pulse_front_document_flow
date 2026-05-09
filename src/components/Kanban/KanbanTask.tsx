import { forwardRef } from 'react';

type KanbanTaskProps = {
  title: string;
};

const KanbanTask = forwardRef<HTMLDivElement, KanbanTaskProps>(function KanbanTask(
  { title },
  ref,
) {
  return (
    <div ref={ref} className="min-h-[100px] kanban-task rounded border border-transparent bg-white p-3 text-xs shadow-sm">
      <div>{title}</div>
    </div>
  );
});

export default KanbanTask;
