'use client';

import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';

import './documentsFlowResizable.css';

const PANEL_TRANSITION = {
  duration: 0.2,
  ease: [0.23, 1, 0.32, 1] as const,
};

type DocumentDetailPanelShellProps = {
  isCollapsed: boolean;
  children: ReactNode;
};

export function DocumentDetailPanelShell({ isCollapsed, children }: DocumentDetailPanelShellProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      // Строка transform, а не `x`: так Motion отдаёт анимацию компоновщику (WAAPI),
      // и она не ждёт главный поток, занятый загрузкой детали.
      animate={{
        opacity: isCollapsed ? 0 : 1,
        transform: isCollapsed ? 'translateX(16px)' : 'translateX(0px)',
      }}
      className="flex h-full min-h-0 flex-col"
      initial={false}
      transition={shouldReduceMotion ? { duration: 0 } : PANEL_TRANSITION}
    >
      {children}
    </motion.div>
  );
}
