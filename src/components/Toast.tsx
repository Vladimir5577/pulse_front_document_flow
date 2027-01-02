'use client';

import {
  CircleCheck,
  CircleExclamation,
  CircleInfo,
  TriangleExclamation,
} from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import type { ReactNode } from 'react';
import {
  toast as sonnerToast,
  Toaster as SonnerToaster,
  type ExternalToast,
  type ToasterProps,
} from 'sonner';

export type ToastStatus = 'default' | 'success' | 'info' | 'warning' | 'error' | 'loading';

export type ToastOptions = ExternalToast;

const DEFAULT_DURATION_MS = 7000;

const ICON_CLASS = 'size-5 shrink-0';

/** Иконки в цветах семантических токенов HeroUI (--success, --danger, --warning, --accent). */
const STATUS_ICONS: Record<ToastStatus, ReactNode> = {
  success: <CircleCheck className={`${ICON_CLASS} text-success`} />,
  info: <CircleInfo className={`${ICON_CLASS} text-accent`} />,
  warning: <TriangleExclamation className={`${ICON_CLASS} text-warning`} />,
  error: <CircleExclamation className={`${ICON_CLASS} text-danger`} />,
  loading: <Spinner size="sm" color="accent" />,
  default: <CircleInfo className={`${ICON_CLASS} text-muted`} />,
};

function resolveOptions(status: ToastStatus, options?: ToastOptions): ToastOptions {
  const duration =
    options?.duration ??
    (status === 'loading' ? Infinity : DEFAULT_DURATION_MS);

  return {
    closeButton: true,
    ...options,
    duration,
  };
}

function dispatch(status: ToastStatus, message: string, options?: ToastOptions) {
  const merged: ToastOptions = {
    ...resolveOptions(status, options),
    icon: options?.icon ?? STATUS_ICONS[status],
  };

  switch (status) {
    case 'success':
      return sonnerToast.success(message, merged);
    case 'info':
      return sonnerToast.info(message, merged);
    case 'warning':
      return sonnerToast.warning(message, merged);
    case 'error':
      return sonnerToast.error(message, merged);
    case 'loading':
      return sonnerToast.loading(message, merged);
    default:
      return sonnerToast(message, merged);
  }
}

/** Уведомления на базе sonner. */
export const toast = {
  /** Показать toast с указанным статусом. */
  show: dispatch,

  success: (message: string, options?: ToastOptions) => dispatch('success', message, options),
  info: (message: string, options?: ToastOptions) => dispatch('info', message, options),
  warning: (message: string, options?: ToastOptions) => dispatch('warning', message, options),
  error: (message: string, options?: ToastOptions) => dispatch('error', message, options),
  loading: (message: string, options?: ToastOptions) => dispatch('loading', message, options),
  default: (message: string, options?: ToastOptions) => dispatch('default', message, options),

  dismiss: sonnerToast.dismiss,
  promise: sonnerToast.promise,
};

type AppToasterProps = ToasterProps;

/** Провайдер toast — подключить один раз в корневом layout. */
export function Toaster({
  position = 'top-right',
  toastOptions,
  ...props
}: AppToasterProps) {
  return (
    <SonnerToaster
      position={position}
      richColors={false}
      icons={{
        success: STATUS_ICONS.success,
        info: STATUS_ICONS.info,
        warning: STATUS_ICONS.warning,
        error: STATUS_ICONS.error,
        loading: STATUS_ICONS.loading,
      }}
      toastOptions={{
        duration: Infinity,
        closeButton: true,
        classNames: {
          toast: '!bg-overlay !text-overlay-foreground !border-border !rounded-xl !shadow-overlay !font-sans !text-sm focus-visible:!ring-2 focus-visible:!ring-focus',
          description: '!text-muted',
          closeButton: '!absolute !top-3 !right-0 !left-auto !bg-overlay !text-overlay-foreground !border-border hover:!bg-default focus-visible:!ring-2 focus-visible:!ring-focus',
          actionButton: '!bg-accent !text-accent-foreground !rounded-md',
          cancelButton: '!bg-default !text-default-foreground !rounded-md',
          icon: 'text-muted',
          success: '[&_[data-icon]]:!text-success',
          error: '[&_[data-icon]]:!text-danger',
          warning: '[&_[data-icon]]:!text-warning',
          info: '[&_[data-icon]]:!text-accent',
          loading: '[&_[data-icon]]:!text-accent',
          default: '[&_[data-icon]]:!text-muted',
        },
        ...toastOptions,
      }}
      {...props}
    />
  );
}
