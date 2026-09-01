import { FileText, FunnelXmark } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { EmptyState as EmptyStateView } from '@heroui-pro/react';

type EmptyStateProps = {
  hasAppliedFilters: boolean;
  onResetAll: () => void;
};

export function EmptyState({ hasAppliedFilters, onResetAll }: EmptyStateProps) {
  if (hasAppliedFilters) {
    return (
      <EmptyStateView>
        <EmptyStateView.Header>
          <EmptyStateView.Media variant="icon">
            <FunnelXmark className="size-6" />
          </EmptyStateView.Media>
          <EmptyStateView.Title>Ничего не найдено</EmptyStateView.Title>
          <EmptyStateView.Description>
            По текущим фильтрам обращения отсутствуют. Попробуйте изменить
            условия поиска.
          </EmptyStateView.Description>
        </EmptyStateView.Header>
        <EmptyStateView.Content>
          <Button variant="secondary" size="sm" onPress={onResetAll}>
            Сбросить фильтры
          </Button>
        </EmptyStateView.Content>
      </EmptyStateView>
    );
  }

  return (
    <EmptyStateView>
      <EmptyStateView.Header>
        <EmptyStateView.Media variant="icon">
          <FileText className="size-6" />
        </EmptyStateView.Media>
        <EmptyStateView.Title>Обращений пока нет</EmptyStateView.Title>
        <EmptyStateView.Description>
          Новые обращения граждан появятся здесь автоматически после подачи.
        </EmptyStateView.Description>
      </EmptyStateView.Header>
    </EmptyStateView>
  );
}
