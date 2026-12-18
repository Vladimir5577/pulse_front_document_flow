'use client';

import type { ReactNode } from 'react';
import { DialogAlertProvider } from './DialogAlert';
import { DialogConfirmProvider } from './DialogConfirm';
import { DialogPromptProvider } from './DialogPrompt';

export type { AlertOptions, ConfirmOptions, PromptOptions } from './types';
export { useAlert } from './DialogAlert';
export { useConfirm, useDismissConfirm } from './DialogConfirm';
export { usePrompt } from './DialogPrompt';

/** Стилизованная замена нативным window.confirm / window.prompt / window.alert (надёжно на тач/мобиле). */
export function DialogProvider({ children }: { children: ReactNode }) {
  return (
    <DialogAlertProvider>
      <DialogConfirmProvider>
        <DialogPromptProvider>{children}</DialogPromptProvider>
      </DialogConfirmProvider>
    </DialogAlertProvider>
  );
}
