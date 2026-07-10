'use client';

import { CircleCheck } from '@gravity-ui/icons';
import { Chip, Disclosure } from '@heroui/react';
import Link from 'next/link';

import { formatDateTimeHumanized } from '@/lib/utils';
import type { NewsItem } from '@/types/features/news';

import { getNewsTypeStyle } from './newsTypeStyle';

interface NewsPostCardProps {
  item: NewsItem;
}

export function NewsPostCard({ item }: NewsPostCardProps) {
  const author = item.author?.name ?? 'Автор не указан';
  const dateLabel = item.createdAt ? formatDateTimeHumanized(item.createdAt) : 'Дата не указана';
  const typeStyle = getNewsTypeStyle(item.type?.value);

  return (
    <article className="flex gap-3 px-4 py-4">
      <div className="flex shrink-0 flex-wrap items-start gap-1.5 pt-0.5">
        <Chip size="sm" color={typeStyle.chipColor} variant="soft">
          {item.type?.label ?? 'Публикация'}
        </Chip>
        {item.isRequiredAcknowledgment ? (
          <Chip size="sm" color="warning" variant="soft">
            Требует ознакомления
          </Chip>
        ) : null}
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <h3 className="text-sm font-semibold md:text-base">
          <Link href={`/news/${item.id}`} className="hover:underline">
            {item.title ?? 'Без заголовка'}
          </Link>
        </h3>

        <Disclosure className="border-default-200 bg-default-100 rounded-xl border">
          <Disclosure.Heading>
            <Disclosure.Trigger className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-sm">
              <CircleCheck className="size-4 shrink-0" style={{ color: typeStyle.iconColor }} />
              <span className="text-muted min-w-0 flex-1 truncate text-left">
                {author} · {dateLabel}
              </span>
              <Disclosure.Indicator />
            </Disclosure.Trigger>
          </Disclosure.Heading>
          <Disclosure.Content>
            <Disclosure.Body className="space-y-3 px-3 pb-3">
              {item.content ? (
                <p className="text-muted text-sm whitespace-pre-line">{item.content}</p>
              ) : (
                <p className="text-muted text-sm italic">Текст публикации отсутствует.</p>
              )}
              {item.coverThumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.coverThumbnailUrl}
                  alt={item.title ?? 'Обложка публикации'}
                  className="h-40 w-full rounded-lg object-cover"
                />
              ) : null}
              <div className="text-muted flex flex-wrap items-center gap-2 text-xs">
                <span>Комментарии: {item.commentCount}</span>
                {item.userStatus ? (
                  <>
                    <span>·</span>
                    <span>{item.userStatus.label}</span>
                  </>
                ) : null}
              </div>
            </Disclosure.Body>
          </Disclosure.Content>
        </Disclosure>
      </div>
    </article>
  );
}
