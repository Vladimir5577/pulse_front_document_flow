'use client';

import { ListCheck } from '@gravity-ui/icons';
import { useLayoutEffect, useSyncExternalStore } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';

type Chrome = {
  count: number;
  isOpen: boolean;
  toggle: () => void;
};

let chrome: Chrome | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useRegisterQuickPurchaseCartChrome(count: number, isOpen: boolean, toggle: () => void) {
  useLayoutEffect(() => {
    chrome = { count, isOpen, toggle };
    emit();
    return () => {
      chrome = null;
      emit();
    };
  }, [count, isOpen, toggle]);
}

/** Иконка состава заявки в шапке — только пока открыт киоск быстрой заявки. */
export function QuickPurchaseCartToggle() {
  const state = useSyncExternalStore(subscribe, () => chrome, () => null);
  if (!state) {
    return null;
  }

  const badge = state.count > 0 ? (state.count >= 100 ? '99+' : String(state.count)) : null;

  return (
    <ButtonIcon
      label={state.isOpen ? 'Скрыть состав заявки' : 'Состав заявки'}
      size="sm"
      variant="tertiary"
      className="relative"
      aria-pressed={state.isOpen}
      onPress={state.toggle}
    >
      <ListCheck className="size-4" />
      {badge ? (
        <span className="absolute -right-1 -top-1 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
          {badge}
        </span>
      ) : null}
    </ButtonIcon>
  );
}
