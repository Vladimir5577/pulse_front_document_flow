import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { commitColumnReorder } from './commitColumnReorder';

describe('commitColumnReorder', () => {
  it('reorders column and computes new position', () => {
    const columns = [
      { id: 1, title: 'A', headerColor: '#000', position: 1 },
      { id: 2, title: 'B', headerColor: '#000', position: 2 },
      { id: 3, title: 'C', headerColor: '#000', position: 3 },
    ];
    const result = commitColumnReorder(columns, 3, 0);
    assert.ok(result);
    assert.equal(result.columns[0]?.id, 3);
    assert.equal(result.columns[1]?.id, 1);
    assert.equal(result.newPosition, 0.5);
  });

  it('returns null when index unchanged', () => {
    const columns = [{ id: 1, title: 'A', headerColor: '#000', position: 1 }];
    assert.equal(commitColumnReorder(columns, 1, 0), null);
  });
});
