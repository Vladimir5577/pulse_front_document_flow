'use client';

import { useMediaQuery } from '@heroui/react';

export function useIsMobile() {
  return useMediaQuery('(max-width: 700px)');
}
