'use client';

import { Spinner } from '@heroui/react';
import { useEffect, useState } from 'react';

import { fetchAuthedBlob } from '@/lib/download';
import type { WeighingPhoto } from '@/types/features/weighing';

export function SessionPhoto({ photo }: { photo: WeighingPhoto }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    fetchAuthedBlob(photo.url)
      .then((blob) => {
        if (!active) {
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (active) {
          setUrl(null);
        }
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [photo.url]);

  return (
    <figure className="overflow-hidden rounded-xl border border-separator">
      <div className="bg-default/40 flex aspect-video items-center justify-center">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt={`Фото ${photo.firstWeight ? 'первого' : 'второго'} взвешивания`}
            className="h-full w-full object-cover"
            src={url}
          />
        ) : (
          <Spinner color="accent" />
        )}
      </div>
      <figcaption className="text-muted px-3 py-2 text-xs">
        {photo.firstWeight ? 'Первое взвешивание' : 'Второе взвешивание'} ·{' '}
        {new Date(photo.createdAt).toLocaleString('ru-RU')}
      </figcaption>
    </figure>
  );
}
