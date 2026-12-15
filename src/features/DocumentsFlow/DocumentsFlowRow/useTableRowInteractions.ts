'use client';

import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';

export type HoveredRowState<T> = {
  item: T;
  anchorRect: DOMRect;
  pointer: { x: number; y: number };
};

export type ContextMenuRowState<T> = {
  item: T;
  position: { x: number; y: number };
};

type UseTableRowInteractionsOptions<T> = {
  data?: readonly T[];
  hoverOpenDelayMs?: number;
  hoverCloseGraceMs?: number;
  isInteractive?: (item: T) => boolean;
  isModalOpen?: boolean;
};

export function useTableRowInteractions<T>({
  data,
  hoverOpenDelayMs = 320,
  hoverCloseGraceMs = 140,
  isInteractive,
  isModalOpen = false,
}: UseTableRowInteractionsOptions<T> = {}) {
  const [hoveredRow, setHoveredRow] = useState<HoveredRowState<T> | null>(null);
  const [contextMenuRow, setContextMenuRow] = useState<ContextMenuRowState<T> | null>(null);

  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const dismissHoverPreview = useCallback(() => {
    clearTimers();
    setHoveredRow(null);
  }, [clearTimers]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  useEffect(() => {
    dismissHoverPreview();
  }, [data, dismissHoverPreview]);

  useEffect(() => {
    if (isModalOpen) {
      dismissHoverPreview();
      setContextMenuRow(null);
    }
  }, [dismissHoverPreview, isModalOpen]);

  useEffect(() => {
    if (!hoveredRow) return;

    const handleScroll = (event: Event) => {
      const target = event.target;
      if (target instanceof Element && target.closest('[data-hover-preview-card="true"]')) {
        return;
      }
      dismissHoverPreview();
    };

    window.addEventListener('scroll', handleScroll, true);
    return () => {
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [dismissHoverPreview, hoveredRow]);

  const handleRowPointerEnter = useCallback(
    (item: T, rowElement: HTMLElement, pointer: { x: number; y: number }) => {
      if (isModalOpen || contextMenuRow !== null) return;
      if (isInteractive && !isInteractive(item)) {
        dismissHoverPreview();
        return;
      }

      clearTimers();
      const initialRect = rowElement.getBoundingClientRect();
      openTimerRef.current = window.setTimeout(() => {
        openTimerRef.current = null;
        if (!rowElement.isConnected) return;
        const liveRect = rowElement.getBoundingClientRect();
        if (
          Math.abs(liveRect.top - initialRect.top) > 4 ||
          Math.abs(liveRect.left - initialRect.left) > 4
        ) {
          return;
        }
        setHoveredRow({
          item,
          anchorRect: liveRect,
          pointer,
        });
      }, hoverOpenDelayMs);
    },
    [clearTimers, contextMenuRow, dismissHoverPreview, hoverOpenDelayMs, isInteractive, isModalOpen],
  );

  const scheduleHoverClose = useCallback(() => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setHoveredRow(null);
    }, hoverCloseGraceMs);
  }, [hoverCloseGraceMs]);

  const handleRowPointerLeave = useCallback(() => {
    scheduleHoverClose();
  }, [scheduleHoverClose]);

  const handleHoverCardPointerEnter = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const handleHoverCardPointerLeave = useCallback(() => {
    scheduleHoverClose();
  }, [scheduleHoverClose]);

  const handleRowContextMenu = useCallback(
    (item: T, event: MouseEvent<HTMLElement>) => {
      if (isModalOpen) return;
      if (isInteractive && !isInteractive(item)) return;

      dismissHoverPreview();
      setContextMenuRow({
        item,
        position: { x: event.clientX, y: event.clientY },
      });
    },
    [dismissHoverPreview, isInteractive, isModalOpen],
  );

  const closeContextMenu = useCallback(() => {
    setContextMenuRow(null);
  }, []);

  return {
    hoveredRow,
    contextMenuRow,
    handleRowPointerEnter,
    handleRowPointerLeave,
    handleHoverCardPointerEnter,
    handleHoverCardPointerLeave,
    handleRowContextMenu,
    closeContextMenu,
    dismissHoverPreview,
  };
}
