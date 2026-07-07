'use client';

import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';

import './documentsFlowResizable.css';

const PANEL_TRANSITION = {
  duration: 0.25,
  ease: [0.16, 1, 0.3, 1] as const,
};

type DocumentDetailPanelShellProps = {
  isCollapsed: boolean;
  children: ReactNode;
};

export function DocumentDetailPanelShell({ isCollapsed, children }: DocumentDetailPanelShellProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      animate={{
        opacity: isCollapsed ? 0 : 1,
        x: isCollapsed ? 20 : 0,
      }}
      className="flex h-full min-h-0 flex-col"
      initial={false}
      transition={shouldReduceMotion ? { duration: 0 } : PANEL_TRANSITION}
    >
      {children}
    </motion.div>
  );
}
