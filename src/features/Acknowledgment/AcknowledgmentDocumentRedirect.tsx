'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export function AcknowledgmentDocumentRedirect({
  documentId,
  href,
}: {
  documentId: number;
  href: string;
}) {
  const router = useRouter();

  useEffect(() => {
    router.replace(`${href}?doc=${documentId}`);
  }, [documentId, href, router]);

  return null;
}
