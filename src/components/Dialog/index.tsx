'use client';

import type { ReactNode } from 'react';
import { DialogConfirmProvider } from './DialogConfirm';
import { DialogPromptProvider } from './DialogPrompt';

export type { ConfirmOptions, PromptOptions } from './types';
export { useConfirm } from './DialogConfirm';
export { usePrompt } from './DialogPrompt';

/** Стилизованная замена нативным window.confirm / window.prompt (надёжно на тач/мобиле). */
export function DialogProvider({ children }: { children: ReactNode }) {
  return (
    <DialogConfirmProvider>
      <DialogPromptProvider>{children}</DialogPromptProvider>
    </DialogConfirmProvider>
  );
}
