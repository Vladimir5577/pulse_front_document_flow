'use client';

import { IncomingDocumentRedirect } from '@/features/DocumentsFlow/IncomingDocuments/IncomingDocumentRedirect';

type IncomingDocumentViewProps = {
  id: number;
};

/** @deprecated Используйте master-detail на `/document-in?doc={id}`. */
export default function IncomingDocumentView({ id }: IncomingDocumentViewProps) {
  return <IncomingDocumentRedirect documentId={id} />;
}
