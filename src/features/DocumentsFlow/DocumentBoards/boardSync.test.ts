import { describe, expect, it } from 'vitest';

import {
  pendingElements,
  pendingFiles,
  rememberAppliedScene,
} from './boardSync';

describe('boardSync', () => {
  it('sends only elements whose version is not on the wire yet', () => {
    const sent = new Map([['a', 1]]);
    const pending = pendingElements(
      [
        { id: 'a', version: 1 },
        { id: 'a', version: 2 },
        { id: 'b', version: 1 },
      ],
      sent,
    );
    expect(pending.map((element) => element.id + element.version)).toEqual(['a2', 'b1']);
  });

  it('does not resend a version bumped while applying a remote packet', () => {
    const sent = new Map([
      ['a', 1],
      ['b', 1],
    ]);
    const before = [
      { id: 'a', version: 1 },
      { id: 'b', version: 3 },
    ];
    rememberAppliedScene(
      before,
      [
        { id: 'a', version: 2 },
        { id: 'b', version: 3 },
      ],
      sent,
    );
    const pending = pendingElements(
      [
        { id: 'a', version: 2 },
        { id: 'b', version: 3 },
      ],
      sent,
    );
    expect(pending.map((element) => element.id)).toEqual(['b']);
  });

  it('keeps a local edit that reconcile did not overwrite', () => {
    const sent = new Map([['a', 1]]);
    rememberAppliedScene([{ id: 'a', version: 4 }], [{ id: 'a', version: 4 }], sent);
    expect(pendingElements([{ id: 'a', version: 4 }], sent).map((element) => element.id)).toEqual(['a']);
  });

  it('sends a file once, and again only if its payload grew', () => {
    const sent = new Map<string, number>();
    const first = pendingFiles({ mouse: { dataURL: 'abc' } }, sent);
    expect(Object.keys(first)).toEqual(['mouse']);
    sent.set('mouse', 3);
    expect(Object.keys(pendingFiles({ mouse: { dataURL: 'abc' } }, sent))).toEqual([]);
    expect(Object.keys(pendingFiles({ mouse: { dataURL: 'abcd' } }, sent))).toEqual(['mouse']);
  });
});
