'use client';

import { Button } from '@heroui/react';
import { i18n } from '@/localization';

export default function ConnectionError() {
  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden">
      <div className="relative z-10 w-full max-w-[386px] px-4 sm:px-3">
        <div className="flex w-full flex-col items-center gap-6 rounded-3xl bg-surface px-6 py-8 text-center text-foreground shadow-overlay">
          <p className="text-base leading-relaxed" role="alert">
            {i18n('connection_error')}, пожалуйста перезагрузите страницу
          </p>
          <Button onPress={() => window.location.reload()}>Обновить страницу</Button>
        </div>
      </div>
    </div>
  );
}
