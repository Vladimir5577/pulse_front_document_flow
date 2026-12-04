import { describe, expect, it } from 'vitest';

import { documentDeadlineClassName } from './documentDetailUtils';

const now = new Date(2026, 11, 3);

describe('documentDeadlineClassName', () => {
  it('muted without a date, on a bad date, and when the document is closed', () => {
    expect(documentDeadlineClassName(null, 'IN_PROGRESS', now)).toBe('text-muted');
    expect(documentDeadlineClassName('2026-13-40', 'IN_PROGRESS', now)).toBe('text-muted');
    expect(documentDeadlineClassName('2026-12-01', 'DONE', now)).toBe('text-muted');
    expect(documentDeadlineClassName('2026-12-01', 'approved', now)).toBe('text-muted');
  });

  it('danger when the calendar day has passed, warning within three days', () => {
    expect(documentDeadlineClassName('2026-12-01', 'IN_PROGRESS', now)).toBe(
      'text-danger font-medium',
    );
    expect(documentDeadlineClassName('2026-12-03', 'VIEWED', now)).toBe('text-warning font-medium');
    expect(documentDeadlineClassName('2026-12-06', 'NEW', now)).toBe('text-warning font-medium');
    expect(documentDeadlineClassName('2026-12-07', 'NEW', now)).toBe('text-muted');
  });
});
