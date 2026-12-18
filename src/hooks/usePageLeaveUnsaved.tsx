'use client';

import { useSidebar } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

export interface UsePageLeaveUnsavedOptions {
  isDirty: boolean;
  onConfirmLeave: () => Promise<boolean>;
}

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
  const onConfirmLeaveRef = useRef(onConfirmLeave);
  const isMobileRef = useRef(isMobile);
  const setMobileOpenRef = useRef(setMobileOpen);
  const mountedRef = useRef(true);
  const allowLeaveRef = useRef(false);
  const guardPushedRef = useRef(false);
  const poppingGuardRef = useRef(false);

  useEffect(() => {
    onConfirmLeaveRef.current = onConfirmLeave;
    isMobileRef.current = isMobile;
    setMobileOpenRef.current = setMobileOpen;
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isDirty) {
      allowLeaveRef.current = false;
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

      guardPushedRef.current = false;

      void onConfirmLeaveRef.current().then((ok) => {
        if (!mountedRef.current) return;
        if (ok) {
          allowLeaveRef.current = true;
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

      void onConfirmLeaveRef.current().then((ok) => {
        if (!mountedRef.current || !ok) return;
        const hadGuard = guardPushedRef.current && isPageLeaveGuardState(window.history.state);
        allowLeaveRef.current = true;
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
