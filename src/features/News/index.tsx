'use client';

import { useEffect, useSyncExternalStore } from 'react';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchNewsList } from '@/redux/news/newsThunk';
import { AddPostBlock } from './blocks/AddPostBlock';
import { CategoriesBlock } from './blocks/CategoriesBlock';
import { FeedBlock } from './blocks/FeedBlock';
import { MandatoryBlock } from './blocks/MandatoryBlock';
import { ProfileBlock } from './blocks/ProfileBlock';

const XL_MEDIA = '(min-width: 1280px)';

function useIsXl() {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(XL_MEDIA);
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    },
    () => window.matchMedia(XL_MEDIA).matches,
    () => false,
  );
}

export default function News() {
  const dispatch = useAppDispatch();
  const isXl = useIsXl();
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canCreatePost = userRoles.includes('ROLE_MANAGER') || userRoles.includes('ROLE_ADMIN');

  useEffect(() => {
    void dispatch(fetchNewsList());
  }, [dispatch]);

  return (
    <div className="mx-auto max-w-7xl px-2 py-4 md:p-6">
      {isXl ? (
        <div className="grid grid-cols-12 gap-6 items-start">
          <div className="col-span-9 space-y-4">
            {canCreatePost && <AddPostBlock />}
            <FeedBlock />
          </div>
          <aside className="col-span-3 space-y-4">
            {/*<ProfileBlock />*/}
            <MandatoryBlock />
            <CategoriesBlock />
          </aside>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {canCreatePost && <AddPostBlock />}
          <CategoriesBlock />
          {/*<MandatoryBlock />*/}
          <FeedBlock />
        </div>
      )}
    </div>
  );
}
