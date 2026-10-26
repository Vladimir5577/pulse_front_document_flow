'use client';

import {
  ArrowRotateLeft,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CirclePlay,
  CircleStop,
} from '@gravity-ui/icons';
import { Button, Card } from '@heroui/react';
import { motion, useReducedMotion } from 'motion/react';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';
import {
  helpDeskTourClose,
  helpDeskTourNextStep,
  helpDeskTourPrevStep,
  helpDeskTourResetProgress,
  helpDeskTourStartLesson,
  helpDeskTourStopLesson,
  helpDeskTourToggleEnabled,
  helpDeskTourToggleMinimized,
} from '@/redux/helpDesk/helpDeskTourSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

import { getTourCatalogForPath } from './tourCatalog';
import { TOUR_AUTO_ADVANCE_DELAY_MS, TOUR_Z_WIDGET } from './tourLayer';
import {
  selectHelpDeskActiveLesson,
  selectHelpDeskActiveStep,
  selectHelpDeskTourCompletedLessons,
  selectHelpDeskTourCurrentStepIndex,
  selectHelpDeskTourIsEnabled,
  selectHelpDeskTourIsMinimized,
  selectHelpDeskTourIsStepCompleted,
} from './tourSelectors';
import type { TourLesson } from './types';
import { TourWidgetHeaderControls } from './TourWidgetHeaderControls';
import { placementToMotionInsets } from './tourWidgetPlacement';
import { useTourWidgetPlacement } from './useTourWidgetPlacement';

const TOUR_MOVE_TRANSITION = {
  type: 'spring',
  stiffness: 170,
  damping: 26,
  mass: 0.9,
} as const;

const TOUR_COLLAPSE_TRANSITION = {
  duration: 0.28,
  ease: [0.16, 1, 0.3, 1] as const,
};

export function TourWidget() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const catalog = getTourCatalogForPath(pathname);
  const lessons: Record<string, TourLesson> = catalog?.lessons ?? {};
  const welcomeText =
    catalog?.welcomeText ??
    'Выберите один из уроков ниже, чтобы начать пошаговое обучение прямо на интерфейсе.';

  const isEnabled = useAppSelector(selectHelpDeskTourIsEnabled);
  const isMinimized = useAppSelector(selectHelpDeskTourIsMinimized);
  const currentStepIndex = useAppSelector(selectHelpDeskTourCurrentStepIndex);
  const completedLessons = useAppSelector(selectHelpDeskTourCompletedLessons);
  const isStepCompleted = useAppSelector(selectHelpDeskTourIsStepCompleted);
  const activeLesson = useAppSelector(selectHelpDeskActiveLesson);
  const activeStep = useAppSelector(selectHelpDeskActiveStep);

  const shouldReduceMotion = useReducedMotion();
  const lessonEntries = Object.entries(lessons);
  const containerRef = useRef<HTMLDivElement>(null);
  const [widgetSize, setWidgetSize] = useState({ width: 384, height: 420 });

  useEffect(() => {
    if (!isStepCompleted || !activeStep || activeStep.actionType === 'none' || !activeLesson) {
      return;
    }
    const timer = setTimeout(() => {
      dispatch(
        helpDeskTourNextStep({
          lessonStepCount: activeLesson.steps.length,
          lessonId: activeLesson.id,
        }),
      );
    }, TOUR_AUTO_ADVANCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isStepCompleted, activeStep, activeLesson, dispatch]);

  useLayoutEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const updateSize = () => {
      const { width, height } = element.getBoundingClientRect();
      setWidgetSize((prev) => {
        if (prev.width === width && prev.height === height) {
          return prev;
        }
        return { width, height };
      });
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(element);
    return () => observer.disconnect();
  }, [isEnabled, isMinimized, activeLesson, currentStepIndex]);

  const placement = useTourWidgetPlacement(
    isEnabled,
    activeLesson ? activeStep?.targetId : undefined,
    widgetSize.width,
    widgetSize.height,
  );

  const insetAnimate = placementToMotionInsets(placement);

  const motionTransition = shouldReduceMotion
    ? { duration: 0 }
    : {
      width: TOUR_COLLAPSE_TRANSITION,
      layout: TOUR_COLLAPSE_TRANSITION,
      top: TOUR_MOVE_TRANSITION,
      right: TOUR_MOVE_TRANSITION,
      bottom: TOUR_MOVE_TRANSITION,
      left: TOUR_MOVE_TRANSITION,
    };

  const collapseTransition = shouldReduceMotion ? { duration: 0 } : TOUR_COLLAPSE_TRANSITION;

  if (!isEnabled) {
    return null;
  }

  return (
    <motion.div
      ref={containerRef}
      // motion types don't accept null insets from placement helper
      animate={
        {
          width: isMinimized ? 320 : 384,
          top: insetAnimate.top ?? undefined,
          right: insetAnimate.right ?? undefined,
          bottom: insetAnimate.bottom ?? undefined,
          left: insetAnimate.left ?? undefined,
        } as never
      }
      className="max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)]"
      initial={false}
      layout={!shouldReduceMotion}
      style={{
        position: 'fixed',
        zIndex: TOUR_Z_WIDGET,
        pointerEvents: 'auto',
      }}
      transition={motionTransition as never}
    >
      <Card className="border-border gap-0 overflow-hidden border p-0 shadow-2xl">
        <Card.Header
          className={cn(
            'bg-default/40 flex-row gap-1.5 px-3',
            isMinimized
              ? 'items-center py-1.5'
              : cn(
                'border-border/60 border-b',
                activeLesson ? 'items-start py-2' : 'items-center py-1.5',
              ),
          )}
        >
          {isMinimized ? (
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="shrink-0 text-base leading-none">🎓</span>
              <span className="text-foreground truncate text-xs font-semibold leading-tight">
                {activeLesson ? activeLesson.title : 'Обучение'}
              </span>
            </div>
          ) : (
            <>
              <span className="shrink-0 text-base leading-none">🎓</span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-foreground truncate text-sm font-bold leading-tight">
                    Интерактивное обучение
                  </span>
                  <TourWidgetHeaderControls
                    className="ml-auto"
                    isMinimized={false}
                    onClose={() => dispatch(helpDeskTourToggleEnabled())}
                    onToggleMinimized={() => dispatch(helpDeskTourToggleMinimized())}
                  />
                </div>
                {activeLesson ? (
                  <span className="text-muted text-[10px] font-medium tracking-wider uppercase">
                    Шаг {currentStepIndex + 1} из {activeLesson.steps.length}
                  </span>
                ) : null}
              </div>
            </>
          )}
          {isMinimized ? (
            <TourWidgetHeaderControls
              isMinimized
              onClose={() => dispatch(helpDeskTourClose())}
              onToggleMinimized={() => dispatch(helpDeskTourToggleMinimized())}
            />
          ) : null}
        </Card.Header>

        <motion.div
          animate={{
            height: isMinimized ? 0 : 'auto',
            opacity: isMinimized ? 0 : 1,
          }}
          className="overflow-hidden"
          initial={false}
          style={{ pointerEvents: isMinimized ? 'none' : 'auto' }}
          transition={collapseTransition}
        >
          <div className="flex max-h-[min(400px,calc(100dvh-10rem))] flex-col gap-4 overflow-y-auto p-4">
            {!activeLesson ? (
              <div className="flex flex-col gap-3">
                <p className="text-muted text-xs leading-relaxed">{welcomeText}</p>

                <div className="mt-1 flex flex-col gap-2.5">
                  {lessonEntries.length === 0 ? (
                    <p className="text-muted text-xs">На этой странице нет доступных уроков.</p>
                  ) : (
                    lessonEntries.map(([key, lesson]) => {
                      const isCompleted = completedLessons[key];
                      return (
                        <div
                          key={key}
                          className="group border-border bg-default/10 hover:bg-default/20 flex flex-col gap-2 rounded-xl border p-3 transition-colors duration-200"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex flex-col gap-0.5">
                              <span className="text-foreground group-hover:text-accent text-sm font-semibold transition-colors">
                                {lesson.title}
                              </span>
                              <span className="text-muted line-clamp-2 text-xs leading-relaxed">
                                {lesson.description}
                              </span>
                            </div>
                            {isCompleted ? (
                              <span className="text-success bg-success/10 flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium">
                                <CircleCheck className="size-3" />
                                Пройден
                              </span>
                            ) : null}
                          </div>
                          <Button
                            className="mt-1 w-full font-medium"
                            size="sm"
                            variant={isCompleted ? 'outline' : 'primary'}
                            onPress={() => dispatch(helpDeskTourStartLesson(key))}
                          >
                            <CirclePlay className="mr-1.5 size-3.5" />
                            {isCompleted ? 'Повторить урок' : 'Начать урок'}
                          </Button>
                        </div>
                      );
                    })
                  )}
                </div>

                {Object.keys(completedLessons).length > 0 ? (
                  <Button
                    className="text-muted hover:text-foreground mt-2"
                    size="sm"
                    variant="ghost"
                    onPress={() => dispatch(helpDeskTourResetProgress())}
                  >
                    <ArrowRotateLeft className="mr-1.5 size-3.5" />
                    Сбросить прогресс
                  </Button>
                ) : null}
              </div>
            ) : (
              <motion.div
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col gap-3.5"
                initial={shouldReduceMotion ? false : { opacity: 0.6, y: 6 }}
                key={`${activeLesson.id}-${currentStepIndex}`}
                transition={collapseTransition}
              >
                <div className="flex flex-col gap-1">
                  <span className="text-accent text-xs font-semibold tracking-wider uppercase">
                    {activeLesson.title}
                  </span>
                  <h3 className="text-foreground text-base leading-tight font-bold">
                    {activeStep?.title}
                  </h3>
                </div>

                <div className="bg-default/30 h-1.5 w-full overflow-hidden rounded-full">
                  {/* Сдвиг полной полоски внутри дорожки вместо width: без пересчёта раскладки,
                      торцы остаются круглыми (scaleX их сплющивал). */}
                  <motion.div
                    animate={{
                      transform: `translateX(${((currentStepIndex + 1) / activeLesson.steps.length - 1) * 100}%)`,
                    }}
                    className="bg-accent h-1.5 w-full rounded-full"
                    initial={false}
                    transition={collapseTransition}
                  />
                </div>

                <p className="text-muted text-xs leading-relaxed">{activeStep?.description}</p>

                <div
                  className={cn(
                    'flex flex-col gap-1.5 rounded-xl border p-3 transition-colors duration-300',
                    isStepCompleted
                      ? 'bg-success/15 border-success/30 text-success-foreground'
                      : 'bg-accent/5 border-accent/20 text-foreground',
                  )}
                >
                  <div className="flex items-center gap-2">
                    {isStepCompleted ? (
                      <div className="bg-success text-success-foreground flex h-5 w-5 shrink-0 items-center justify-center rounded-full">
                        <CircleCheck className="size-3.5" />
                      </div>
                    ) : (
                      <div className="bg-accent/20 text-accent flex h-5 w-5 shrink-0 animate-pulse items-center justify-center rounded-full">
                        <span className="bg-accent h-2 w-2 rounded-full" />
                      </div>
                    )}
                    <span className="text-xs font-bold tracking-wider uppercase">
                      {isStepCompleted ? 'Задание выполнено!' : 'Задание:'}
                    </span>
                  </div>
                  <p className="pl-7 text-xs leading-relaxed font-medium">{activeStep?.taskText}</p>
                </div>
              </motion.div>
            )}
          </div>

          {activeLesson ? (
            <div className="border-border/60 bg-default/20 flex items-center justify-between border-t px-4 py-3">
              <Button
                className="font-medium"
                isDisabled={currentStepIndex === 0}
                size="sm"
                variant="outline"
                onPress={() => dispatch(helpDeskTourPrevStep())}
              >
                <ChevronLeft className="mr-1 size-4" />
                Назад
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  className="text-danger font-medium"
                  size="sm"
                  variant="ghost"
                  onPress={() => dispatch(helpDeskTourStopLesson())}
                >
                  <CircleStop className="mr-1 size-4" />
                  Выйти
                </Button>

                <Button
                  className={cn(
                    'font-bold',
                    isStepCompleted && 'bg-success text-success-foreground hover:bg-success/90',
                  )}
                  isDisabled={activeStep?.id === 'create-step-types' && !isStepCompleted}
                  size="sm"
                  variant={isStepCompleted ? 'primary' : 'outline'}
                  onPress={() =>
                    dispatch(
                      helpDeskTourNextStep({
                        lessonStepCount: activeLesson.steps.length,
                        lessonId: activeLesson.id,
                      }),
                    )
                  }
                >
                  {currentStepIndex === activeLesson.steps.length - 1 ? 'Завершить' : 'Далее'}
                  <ChevronRight className="ml-1 size-4" />
                </Button>
              </div>
            </div>
          ) : null}
        </motion.div>
      </Card>
    </motion.div>
  );
}
