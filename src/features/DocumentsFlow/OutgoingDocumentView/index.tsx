'use client';

import { OutgoingDocumentRedirect } from '@/features/DocumentsFlow/OutgoingDocuments/OutgoingDocumentRedirect';

type OutgoingDocumentViewProps = {
  id: number;
};

/** @deprecated Используйте master-detail на `/document-out?doc={id}`. */
export default function OutgoingDocumentView({ id }: OutgoingDocumentViewProps) {
  return <OutgoingDocumentRedirect documentId={id} />;
}
