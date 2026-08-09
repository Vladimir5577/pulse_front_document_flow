export function ColumnEmptyState({ isDropTarget }: { isDropTarget: boolean }) {
  if (isDropTarget) {
    return (
      <div
        className="border-accent kanban__drop-indicator box-border min-h-[var(--kanban-drop-height,2.5rem)] w-full min-w-0 shrink-0"
        data-drop-target
      />
    );
  }

  return (
    <span data-kanban-empty className="text-muted w-full py-6 text-center text-sm">
      Нет задач
    </span>
  );
}
