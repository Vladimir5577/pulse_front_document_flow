'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

type IncomingDocumentRedirectProps = {
  documentId: number;
};

export function IncomingDocumentRedirect({ documentId }: IncomingDocumentRedirectProps) {
  const router = useRouter();

  useEffect(() => {
    router.replace(`/document-in?doc=${documentId}`);
  }, [documentId, router]);

  return null;
}
