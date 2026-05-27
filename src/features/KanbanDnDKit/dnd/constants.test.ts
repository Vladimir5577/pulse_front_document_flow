import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import {
  cardSortableId,
  columnSortableId,
  parseCardSortableId,
  parseColumnSortableId,
} from './constants';

describe('kanban dnd sortable ids', () => {
  it('keeps column and card ids distinct for the same numeric id', () => {
    assert.notEqual(columnSortableId(5), cardSortableId(5));
    assert.equal(parseColumnSortableId(columnSortableId(5)), 5);
    assert.equal(parseCardSortableId(cardSortableId(5)), 5);
    assert.equal(parseColumnSortableId(cardSortableId(5)), null);
    assert.equal(parseCardSortableId(columnSortableId(5)), null);
  });
});
