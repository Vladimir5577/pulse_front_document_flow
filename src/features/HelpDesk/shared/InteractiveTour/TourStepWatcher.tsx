'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { helpDeskTourCompleteStep } from '@/redux/helpDesk/helpDeskTourSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

import {
  selectHelpDeskActiveStep,
  selectHelpDeskTourActiveLessonId,
  selectHelpDeskTourDomain,
  selectHelpDeskTourIsEnabled,
  selectHelpDeskTourIsStepCompleted,
} from './tourSelectors';

function isInsideId(node: EventTarget | null, id: string): boolean {
  if (!(node instanceof Element)) return false;
  const el = document.getElementById(id);
  if (!el) return false;
  return el === node || el.contains(node);
}

/**
 * Внешняя детекция выполнения шагов тура — domain UI не вызывает completeStep.
 */
export function TourStepWatcher() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const router = useRouter();
  const isEnabled = useAppSelector(selectHelpDeskTourIsEnabled);
  const isStepCompleted = useAppSelector(selectHelpDeskTourIsStepCompleted);
  const activeStep = useAppSelector(selectHelpDeskActiveStep);
  const activeLessonId = useAppSelector(selectHelpDeskTourActiveLessonId);
  const domain = useAppSelector(selectHelpDeskTourDomain);
  const cardId = useAppSelector((state) => state.projects.cardView.cardId);

  // Docs create-lesson: auto-navigate / complete open step by path
  useEffect(() => {
    if (!isEnabled || domain !== 'documents' || activeLessonId !== 'create' || !activeStep) {
      return;
    }

    if (activeStep.id === 'create-step-open') {
      if (pathname.startsWith('/documents-flow')) {
        dispatch(helpDeskTourCompleteStep('create-step-open'));
      }
      return;
    }

    if (!pathname.startsWith('/documents-flow')) {
      router.push('/documents-flow');
    }
  }, [activeLessonId, activeStep, dispatch, domain, isEnabled, pathname, router]);

  // Kanban: open card via Redux cardView
  useEffect(() => {
    if (!isEnabled || domain !== 'kanban' || !activeStep) return;
    if (activeStep.id === 'edit-step-open' && cardId != null) {
      dispatch(helpDeskTourCompleteStep('edit-step-open'));
    }
  }, [activeStep, cardId, dispatch, domain, isEnabled]);

  // DOM event watchers
  useEffect(() => {
    if (!isEnabled || !activeStep || isStepCompleted) return;
    if (activeStep.actionType === 'none') return;

    const stepId = activeStep.id;
    const actionType = activeStep.actionType;
    const listenId = activeStep.actionTargetId ?? activeStep.targetId;

    const complete = () => {
      dispatch(helpDeskTourCompleteStep(stepId));
    };

    if (actionType === 'input') {
      const onInput = (event: Event) => {
        if (!isInsideId(event.target, listenId) && !isInsideId(event.target, activeStep.targetId)) {
          return;
        }
        const target = event.target;
        if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
          if (target.value.trim().length > 0) {
            complete();
          }
          return;
        }
        if (target instanceof HTMLElement && (target.textContent?.trim().length ?? 0) > 0) {
          complete();
        }
      };
      document.addEventListener('input', onInput, true);
      return () => document.removeEventListener('input', onInput, true);
    }

    if (actionType === 'click' || actionType === 'select_row' || actionType === 'click_tab') {
      const onPointer = (event: Event) => {
        if (isInsideId(event.target, listenId) || isInsideId(event.target, activeStep.targetId)) {
          complete();
        }
      };
      document.addEventListener('pointerup', onPointer, true);
      document.addEventListener('click', onPointer, true);
      return () => {
        document.removeEventListener('pointerup', onPointer, true);
        document.removeEventListener('click', onPointer, true);
      };
    }

    return undefined;
  }, [activeStep, dispatch, isEnabled, isStepCompleted]);

  return null;
}
