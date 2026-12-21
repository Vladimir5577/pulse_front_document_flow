'use client';

import { useSidebar } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { useDismissConfirm } from '@/components/Dialog';

export interface UsePageLeaveUnsavedOptions {
  isDirty: boolean;
  onConfirmLeave: () => Promise<boolean>;
}

const BACK_LEAVE_FALLBACK_MS = 150;

function isPageLeaveGuardState(state: unknown): boolean {
  return (
    typeof state === 'object' &&
    state !== null &&
    '__pageLeaveGuard' in state &&
    (state as { __pageLeaveGuard?: unknown }).__pageLeaveGuard === true
  );
}

/**
 * Предупреждает о несохранённых изменениях при уходе со страницы:
 * закрытии/обновлении вкладки (`beforeunload`), переходе «Назад» (`popstate`)
 * и кликах по ссылкам (`<a>`).
 */
export function usePageLeaveUnsaved({ isDirty, onConfirmLeave }: UsePageLeaveUnsavedOptions) {
  const router = useRouter();
  const { isMobile, setMobileOpen } = useSidebar();
  const dismissConfirm = useDismissConfirm();
  const onConfirmLeaveRef = useRef(onConfirmLeave);
  const dismissConfirmRef = useRef(dismissConfirm);
  const isDirtyRef = useRef(isDirty);
  const isMobileRef = useRef(isMobile);
  const setMobileOpenRef = useRef(setMobileOpen);
  const mountedRef = useRef(true);
  const allowLeaveRef = useRef(false);
  const guardPushedRef = useRef(false);
  const poppingGuardRef = useRef(false);
  const confirmingRef = useRef(false);
  const confirmSeqRef = useRef(0);
  const leaveCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    onConfirmLeaveRef.current = onConfirmLeave;
    dismissConfirmRef.current = dismissConfirm;
    isDirtyRef.current = isDirty;
    isMobileRef.current = isMobile;
    setMobileOpenRef.current = setMobileOpen;
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      leaveCleanupRef.current?.();
      leaveCleanupRef.current = null;
      if (confirmingRef.current) {
        confirmSeqRef.current += 1;
        confirmingRef.current = false;
        dismissConfirmRef.current();
      }
    };
  }, []);

  useEffect(() => {
    if (!isDirty) {
      leaveCleanupRef.current?.();
      leaveCleanupRef.current = null;
      allowLeaveRef.current = false;
      if (confirmingRef.current) {
        confirmSeqRef.current += 1;
        confirmingRef.current = false;
        dismissConfirmRef.current();
      }
      if (guardPushedRef.current) {
        guardPushedRef.current = false;
        if (isPageLeaveGuardState(window.history.state)) {
          poppingGuardRef.current = true;
          window.addEventListener(
            'popstate',
            () => {
              queueMicrotask(() => {
                poppingGuardRef.current = false;
              });
            },
            { once: true },
          );
          window.history.back();
        }
      }
      return;
    }

    if (!guardPushedRef.current) {
      if (!isPageLeaveGuardState(window.history.state)) {
        window.history.pushState({ __pageLeaveGuard: true }, '');
      }
      guardPushedRef.current = true;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (allowLeaveRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    };

    const handlePopState = () => {
      if (allowLeaveRef.current) return;

      if (poppingGuardRef.current) {
        poppingGuardRef.current = false;
        if (!isPageLeaveGuardState(window.history.state)) {
          window.history.pushState({ __pageLeaveGuard: true }, '');
        }
        guardPushedRef.current = true;
        return;
      }

      if (confirmingRef.current) {
        const hadGuard = guardPushedRef.current;
        confirmSeqRef.current += 1;
        confirmingRef.current = false;
        guardPushedRef.current = false;
        dismissConfirmRef.current();
        if (hadGuard) {
          if (!isPageLeaveGuardState(window.history.state)) {
            window.history.pushState({ __pageLeaveGuard: true }, '');
          }
          guardPushedRef.current = true;
        }
        return;
      }

      guardPushedRef.current = false;
      confirmingRef.current = true;
      const seq = ++confirmSeqRef.current;

      void onConfirmLeaveRef
        .current()
        .catch(() => false)
        .then((ok) => {
          if (!mountedRef.current || confirmSeqRef.current !== seq) return;
          confirmingRef.current = false;
          if (ok) {
            leaveCleanupRef.current?.();
            allowLeaveRef.current = true;
            let finished = false;
            const finishLeave = () => {
              if (finished) return;
              finished = true;
              leaveCleanupRef.current = null;
              window.removeEventListener('popstate', onLeavePopState);
              window.clearTimeout(fallbackTimer);
              allowLeaveRef.current = false;
            };
            const onLeavePopState = () => {
              queueMicrotask(finishLeave);
            };
            const fallbackTimer = window.setTimeout(() => {
              finishLeave();
              if (
                mountedRef.current &&
                isDirtyRef.current &&
                !isPageLeaveGuardState(window.history.state)
              ) {
                window.history.pushState({ __pageLeaveGuard: true }, '');
                guardPushedRef.current = true;
              }
            }, BACK_LEAVE_FALLBACK_MS);
            leaveCleanupRef.current = finishLeave;
            window.addEventListener('popstate', onLeavePopState, { once: true });
            window.history.back();
          } else {
            if (!isPageLeaveGuardState(window.history.state)) {
              window.history.pushState({ __pageLeaveGuard: true }, '');
            }
            guardPushedRef.current = true;
          }
        });
    };

    const handleDocumentClick = (event: MouseEvent) => {
      if (
        allowLeaveRef.current ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const anchor = (event.target as Element | null)?.closest?.('a');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) {
        return;
      }

      const rawHref = anchor.getAttribute('href');
      if (!rawHref || rawHref.startsWith('#')) {
        return;
      }

      let targetUrl: URL;
      try {
        targetUrl = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (targetUrl.href === window.location.href) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      if (confirmingRef.current) {
        return;
      }

      confirmingRef.current = true;
      const seq = ++confirmSeqRef.current;

      void onConfirmLeaveRef
        .current()
        .catch(() => false)
        .then((ok) => {
          if (!mountedRef.current || confirmSeqRef.current !== seq) return;
          confirmingRef.current = false;
          if (!ok) return;

          const hadGuard = guardPushedRef.current && isPageLeaveGuardState(window.history.state);
          guardPushedRef.current = false;
          if (isMobileRef.current) {
            setMobileOpenRef.current(false);
          }
          if (targetUrl.origin === window.location.origin) {
            const nextHref = `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`;
            const scroll = targetUrl.pathname !== window.location.pathname;
            if (hadGuard) {
              router.replace(nextHref, { scroll });
            } else {
              router.push(nextHref, { scroll });
            }
          } else {
            allowLeaveRef.current = true;
            window.location.assign(targetUrl.href);
          }
        });
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('popstate', handlePopState);
    document.addEventListener('click', handleDocumentClick, true);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('popstate', handlePopState);
      document.removeEventListener('click', handleDocumentClick, true);
    };
  }, [isDirty, router]);
}
