'use client';

import { Check } from '@gravity-ui/icons';
import { Button, Chip } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { acknowledgeNews } from '@/redux/news/newsThunk';
import { isNewsAcknowledged } from '../newsAcknowledgment';

export function MandatoryBlock() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const items = useAppSelector((state) => state.news.items);
  const acknowledgingPostId = useAppSelector((state) => state.news.acknowledgingPostId);

  const unacknowledgedItems = useMemo(
    () => items.filter((item) => item.isRequiredAcknowledgment && !isNewsAcknowledged(item)),
    [items],
  );

  const handleQuickAcknowledge = useCallback(
    async (postId: number) => {
      try {
        await dispatch(acknowledgeNews(postId));
        toast.success('Статус обновлен', {
          description: 'Публикация отмечена как ознакомленная.',
        });
      } catch {
        // Ошибка обрабатывается в apiFetch
      }
    },
    [dispatch],
  );

  return (
    <div
      id="tour-news-mandatory"
      className="rounded-2xl border border-default-200 bg-surface p-4 shadow-sm space-y-3"
    >
      <div className="flex items-center justify-between border-b border-default-100 pb-2">
        <h4 className="text-xs font-bold text-muted uppercase tracking-wider">К ознакомлению</h4>
        {unacknowledgedItems.length > 0 && (
          <Chip size="sm" color="warning" className="font-bold text-white scale-90">
            {unacknowledgedItems.length}
          </Chip>
        )}
      </div>

      {unacknowledgedItems.length > 0 ? (
        <div className="flex flex-col gap-3 max-h-[350px] overflow-y-auto pr-1">
          {unacknowledgedItems.map((item) => {
            const isAcknowledging = acknowledgingPostId === item.id;

            return (
              <div
                key={item.id}
                className="group rounded-xl border border-default-100 p-2.5 hover:border-warning/30 hover:bg-warning/5 transition-colors duration-200"
              >
                <span className="text-[10px] font-bold text-muted uppercase">
                  {item.type?.label ?? 'Публикация'}
                </span>
                <h5
                  onClick={() => router.push(`/news/${item.id}`)}
                  className="mt-0.5 cursor-pointer text-xs font-semibold leading-snug text-foreground hover:text-accent hover:underline line-clamp-2"
                >
                  {item.title ?? 'Без заголовка'}
                </h5>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[10px] text-muted-foreground truncate max-w-[60%]">
                    {item.author?.name || 'Автор'}
                  </span>
                  <Button
                    size="sm"
                    variant="primary"
                    className="h-6 min-h-6 rounded-lg px-2 text-[10px] font-bold"
                    isDisabled={isAcknowledging}
                    onPress={() => handleQuickAcknowledge(item.id)}
                  >
                    {isAcknowledging ? '...' : 'Прочел'}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-6 text-center space-y-2">
          <Check className="size-8 text-success" />
          <p className="text-xs font-medium text-foreground">Отличная работа!</p>
          <p className="text-[10px] text-muted-foreground max-w-[180px]">
            Вы ознакомились со всеми обязательными публикациями.
          </p>
        </div>
      )}
    </div>
  );
}
