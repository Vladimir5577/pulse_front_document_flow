'use client';

import type { ReactNode } from 'react';

import { RightsDeniedModal } from '@/features/Projects/modals/RightsDeniedModal';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setRightsDeniedModalOpen } from '@/redux/taskView/slices';

export default function ProjectsLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const isRightsModalOpen = useAppSelector((state) => state.taskView.rightsDeniedModalOpen);

  return (
    <>
      {children}
      <RightsDeniedModal
        isOpen={isRightsModalOpen}
        onOpenChange={(open) => dispatch(setRightsDeniedModalOpen(open))}
      />
    </>
  );
}
