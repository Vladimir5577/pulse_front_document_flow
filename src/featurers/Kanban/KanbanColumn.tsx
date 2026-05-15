import ColumnHeader from './ColumnHeader';
import KanbanTask from './KanbanTask';
import { KanbanColumnItem, KanbanTaskItem } from '@/types/global';

type KanbanColumnProps = {
  column: KanbanColumnItem;
  tasks: KanbanTaskItem[];
  onTaskRef: (taskId: string, element: HTMLDivElement | null) => void;
  onColumnRef: (columnId: number, element: HTMLDivElement | null) => void;
};

export default function KanbanColumn({
  column,
  tasks,
  onTaskRef,
  onColumnRef,
}: KanbanColumnProps) {
  return (
    <div
      ref={(element) => onColumnRef(column.id, element)}
      id={'column-' + column.id}
      className={`min-h-full w-full shrink-0 p-3 md:w-[300px] ${column.color}`}
    >
      <ColumnHeader column={column} />
      <div data-task-list className={'mt-2 flex flex-col gap-2 ' + (tasks.length ? 'rounded border border-black p-2' : '')}>
        {tasks.map((task) => (
          <KanbanTask
            key={task.id}
            title={task.title}
            ref={(element) => {
              onTaskRef(task.id, element);
            }}
          />
        ))}
      </div>
    </div>
  );
}
