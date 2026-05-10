import { addColumn } from '@/redux/kanban/kanbanSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { Button } from '@heroui/react';

const COLOR_CLASSES = ['bg-red-300', 'bg-blue-300'];

export default function KanbanAddColumnActions() {
  const dispatch = useAppDispatch();
  const columns = useAppSelector((state) => state.kanban.columns);
  const nextColor = COLOR_CLASSES[columns.length % COLOR_CLASSES.length];
  const nextColumnId = columns.length === 0 ? 1 : Math.max(...columns.map((column) => column.id)) + 1;

  return (
    <Button
      type="button"
      fullWidth
      variant="primary"
      onPress={() =>
        dispatch(
          addColumn({
            id: nextColumnId,
            color: nextColor,
            title: 'Новая колонка',
          })
        )
      }
    >
      Добавить колонку
    </Button>
  );
}
