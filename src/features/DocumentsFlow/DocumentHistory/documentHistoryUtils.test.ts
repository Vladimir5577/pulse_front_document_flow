import { describe, expect, it } from 'vitest';

import {
  buildDocumentHistoryUrl,
  parseDocumentHistorySearchParams,
} from './documentHistoryUtils';

describe('documentHistoryUtils', () => {
  it('buildDocumentHistoryUrl for incoming', () => {
    expect(buildDocumentHistoryUrl('incoming', 85, 1746)).toBe(
      '/document-in/history?doc=85&user=1746',
    );
  });

  it('buildDocumentHistoryUrl for outgoing', () => {
    expect(buildDocumentHistoryUrl('outgoing', 42, 10)).toBe(
      '/document-out/history?doc=42&user=10',
    );
  });

  it('parseDocumentHistorySearchParams returns ids for valid params', () => {
    expect(parseDocumentHistorySearchParams('85', '1746')).toEqual({
      documentId: 85,
      userId: 1746,
    });
  });

  it('parseDocumentHistorySearchParams returns null for invalid params', () => {
    expect(parseDocumentHistorySearchParams(null, '1746')).toBeNull();
    expect(parseDocumentHistorySearchParams('85', '0')).toBeNull();
    expect(parseDocumentHistorySearchParams('abc', '1746')).toBeNull();
  });
});
