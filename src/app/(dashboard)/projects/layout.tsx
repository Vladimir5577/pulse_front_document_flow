'use client';

import type { ReactNode } from 'react';

import { RightsDeniedModal } from '@/features/Projects/modals/RightsDeniedModal';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setRightsDeniedModalOpen } from '@/redux/projects/projectsSlice';

export default function ProjectsLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const isRightsModalOpen = useAppSelector((state) => state.projects.rightsDeniedModalOpen);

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
