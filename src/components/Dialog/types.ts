export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export interface PromptOptions {
  title: string;
  label?: string;
  defaultValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  required?: boolean;
}

/** Длительность exit-анимации Modal — resolve и очистка контента после неё, чтобы не мигало. */
export const MODAL_CLOSE_MS = 200;
