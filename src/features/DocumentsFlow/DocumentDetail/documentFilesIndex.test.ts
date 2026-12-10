import { describe, expect, it } from 'vitest';

import type {
  DocumentAttachmentDto,
  DocumentCommentDto,
} from '@/types/features/documentsFlow';

import {
  buildDocumentFilesIndex,
  getExtensionBadgeClass,
  getFileExtension,
  groupDocumentFilesByMonth,
  groupDocumentFilesBySource,
} from './documentFilesIndex';

const attachment = (
  partial: Partial<DocumentAttachmentDto> & Pick<DocumentAttachmentDto, 'id' | 'filename'>,
): DocumentAttachmentDto => ({
  size: null,
  createdAt: null,
  contentType: null,
  ...partial,
});

const comment = (
  partial: Partial<DocumentCommentDto> & Pick<DocumentCommentDto, 'id'>,
): DocumentCommentDto => ({
  body: '',
  author: null,
  authorId: 1,
  createdAt: null,
  files: [],
  ...partial,
});

describe('getFileExtension', () => {
  it('returns lowercase extension', () => {
    expect(getFileExtension('report.PDF')).toBe('pdf');
    expect(getFileExtension('a.b.tsx')).toBe('tsx');
  });

  it('returns empty when no extension', () => {
    expect(getFileExtension('README')).toBe('');
    expect(getFileExtension('.env')).toBe('');
    expect(getFileExtension('file.')).toBe('');
  });
});

describe('getExtensionBadgeClass', () => {
  it('is stable for the same extension', () => {
    expect(getExtensionBadgeClass('a.html')).toBe(getExtensionBadgeClass('b.html'));
  });
});

describe('buildDocumentFilesIndex', () => {
  it('merges document attachments and comment files, newest first', () => {
    const files = buildDocumentFilesIndex(
      [
        attachment({ id: 1, filename: 'doc.pdf', createdAt: '2026-08-01T10:00:00Z' }),
        attachment({ id: 2, filename: 'old.pdf', createdAt: '2026-06-01T10:00:00Z' }),
      ],
      [
        comment({
          id: 10,
          canEdit: true,
          author: { id: 7, fullName: 'Иванов И. И.' },
          files: [
            {
              id: 100,
              filename: 'from-chat.jpg',
              size: 100,
              createdAt: '2026-08-05T12:00:00Z',
            },
          ],
        }),
      ],
    );

    expect(files.map((f) => f.key)).toEqual([
      'comment-10-100',
      'document-1',
      'document-2',
    ]);
    expect(files[0]).toMatchObject({
      source: 'comment',
      commentId: 10,
      filename: 'from-chat.jpg',
      canEdit: true,
      authorName: 'Иванов И. И.',
    });
    expect(files[1].source).toBe('document');
  });

  it('uses canEditFiles for the office pencil', () => {
    const files = buildDocumentFilesIndex(
      [],
      [
        comment({
          id: 1,
          canEdit: true,
          canEditFiles: false,
          files: [{ id: 1, filename: 'a.docx', size: 1, createdAt: '2026-01-01T00:00:00Z' }],
        }),
        comment({
          id: 2,
          canEditFiles: true,
          files: [{ id: 2, filename: 'b.docx', size: 1, createdAt: '2026-01-02T00:00:00Z' }],
        }),
        comment({
          id: 3,
          canEdit: true,
          files: [{ id: 3, filename: 'c.docx', size: 1, createdAt: '2026-01-03T00:00:00Z' }],
        }),
      ],
    );

    expect(files.find((file) => file.id === 1)?.canEdit).toBe(false);
    expect(files.find((file) => file.id === 1)?.authorName).toBeNull();
    expect(files.find((file) => file.id === 2)?.canEdit).toBe(true);
    expect(files.find((file) => file.id === 3)?.canEdit).toBe(true);
  });

  it('returns empty for empty inputs', () => {
    expect(buildDocumentFilesIndex([], [])).toEqual([]);
  });
});

describe('groupDocumentFilesByMonth', () => {
  it('groups by month, newest months first', () => {
    const groups = groupDocumentFilesByMonth(
      buildDocumentFilesIndex(
        [
          attachment({ id: 1, filename: 'a.pdf', createdAt: '2026-08-10T09:00:00Z' }),
          attachment({ id: 2, filename: 'b.pdf', createdAt: '2026-07-01T09:00:00Z' }),
          attachment({ id: 3, filename: 'c.pdf', createdAt: '2026-08-11T09:00:00Z' }),
        ],
        [],
      ),
    );

    expect(groups.map((g) => g.key)).toEqual(['2026-08', '2026-07']);
    expect(groups[0].files.map((f) => f.id)).toEqual([3, 1]);
    expect(groups[0].label.toLowerCase()).toContain('2026');
  });

  it('puts undated files in a trailing group', () => {
    const groups = groupDocumentFilesByMonth(
      buildDocumentFilesIndex([attachment({ id: 1, filename: 'no-date.pdf' })], []),
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe('unknown');
    expect(groups[0].label).toBe('Без даты');
  });
});

describe('groupDocumentFilesBySource', () => {
  it('splits into document and comment groups, omitting empty ones', () => {
    const indexed = buildDocumentFilesIndex(
      [attachment({ id: 1, filename: 'main.docx' })],
      [
        comment({
          id: 5,
          files: [{ id: 50, filename: 'chat.pdf', size: 120, createdAt: '2026-08-05T12:00:00Z' }],
        }),
      ],
    );

    const groups = groupDocumentFilesBySource(indexed);
    expect(groups.map((g) => ({ key: g.key, label: g.label, ids: g.files.map((f) => f.id) }))).toEqual([
      { key: 'document', label: 'Файлы документа', ids: [1] },
      { key: 'comment', label: 'Из обсуждения', ids: [50] },
    ]);

    expect(
      groupDocumentFilesBySource(
        buildDocumentFilesIndex([attachment({ id: 2, filename: 'only-doc.pdf' })], []),
      ).map((g) => g.key),
    ).toEqual(['document']);
  });
});
