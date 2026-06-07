'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

type OutgoingDocumentRedirectProps = {
  documentId: number;
};

export function OutgoingDocumentRedirect({ documentId }: OutgoingDocumentRedirectProps) {
  const router = useRouter();

  useEffect(() => {
    router.replace(`/document-out?doc=${documentId}`);
  }, [documentId, router]);

  return null;
}
