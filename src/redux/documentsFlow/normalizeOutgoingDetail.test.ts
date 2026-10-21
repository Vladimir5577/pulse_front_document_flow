import { describe, expect, it } from 'vitest';

import type { OutgoingDocumentDetailResponse } from '@/types/features/documentsFlow';

import { prepareOutgoingDetailResponse } from './normalizeOutgoingDetail';

const detail = (
  patch: Partial<OutgoingDocumentDetailResponse> = {},
): OutgoingDocumentDetailResponse => ({
  document: {
    id: 180,
    name: 'демо-Протокол',
    isPublished: false,
    documentType: null,
    organization: null,
    createdBy: null,
  },
  executors: [],
  recipients: [],
  files: [{ id: 9, filename: 'протокол.docx' }],
  comments: [],
  permissions: {
    canView: true,
    canEdit: true,
    canPublish: true,
    canChangeRecipientStatus: false,
  },
  allowedDocumentStatuses: [
    { value: 'NEW', label: 'Новый' },
    { value: 'DRAFT', label: 'Черновик' },
  ],
  ...patch,
});

describe('prepareOutgoingDetailResponse', () => {
  it('keeps open files when the recipients response omits them', () => {
    const current = detail();
    const prepared = prepareOutgoingDetailResponse(
      {
        document: current.document,
        executors: [],
        recipients: [{ recipientId: 1, role: 'RECIPIENT', user: { id: 2, fullName: 'Иванов' } }],
        permissions: current.permissions,
      },
      current,
    );

    expect(prepared.files).toEqual(current.files);
    expect(prepared.recipients).toHaveLength(1);
  });

  it('uses an explicit empty file list from the server', () => {
    const prepared = prepareOutgoingDetailResponse(
      { ...detail(), files: [] },
      detail(),
    );

    expect(prepared.files).toEqual([]);
  });
});
