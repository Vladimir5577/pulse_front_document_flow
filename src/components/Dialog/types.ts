export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

/** Односоставное уведомление: только «Понятно», без выбора. */
export interface AlertOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
}

export interface PromptOptions {
  title: string;
  label?: string;
  defaultValue?: string;
  fallbackValue?: string;
  selectOnOpen?: boolean;
  placeholder?: string;
  confirmLabel?: string;
  required?: boolean;
  multiline?: boolean;
  attachFile?: boolean;
}

export type PromptFileResult = { value: string; files: File[] };

/** Длительность exit-анимации Modal — resolve и очистка контента после неё, чтобы не мигало. */
export const MODAL_CLOSE_MS = 200;
