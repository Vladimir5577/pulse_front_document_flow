import { AcknowledgmentDocumentRedirect } from '@/features/Acknowledgment/AcknowledgmentDocumentRedirect';

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function AcknowledgmentAdminDocumentPage({ params }: PageProps) {
  const { id } = await params;
  const documentId = Number.parseInt(id, 10);

  if (!Number.isFinite(documentId) || documentId <= 0) {
    return <p className="p-4 text-sm">Некорректный идентификатор документа</p>;
  }

  return <AcknowledgmentDocumentRedirect documentId={documentId} href="/acknowledgment/admin" />;
}
