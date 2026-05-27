import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import type { KanbanItem } from '@/types/features/projects';
import { commitCardMove } from './commitCardMove';

function card(id: number, status: string, position: number): KanbanItem {
  return {
    id,
    title: `Task ${id}`,
    description: null,
    position,
    status,
    priority: null,
    dueDate: null,
    labels: [],
    assignees: [],
    checklistTotal: 0,
    checklistDone: 0,
    commentsCount: 0,
    updatedAt: null,
  };
}

describe('commitCardMove', () => {
  it('moves card within column and assigns fractional position', () => {
    const items = [card(1, '10', 1), card(2, '10', 2), card(3, '10', 3)];
    const result = commitCardMove(items, 3, '10', 0);
    assert.ok(result);
    assert.equal(result.items.find((i) => i.id === 3)?.position, 0.5);
    assert.equal(result.items.filter((i) => i.status === '10').length, 3);
  });

  it('moves card to another column at end', () => {
    const items = [card(1, '10', 1), card(2, '20', 1)];
    const result = commitCardMove(items, 1, '20', 1);
    assert.ok(result);
    assert.equal(result.columnId, 20);
    assert.equal(result.items.find((i) => i.id === 1)?.status, '20');
    assert.equal(result.items.filter((i) => i.status === '10').length, 0);
    assert.equal(result.items.filter((i) => i.status === '20').length, 2);
  });

  it('returns null for unknown card', () => {
    assert.equal(commitCardMove([card(1, '10', 1)], 99, '10', 0), null);
  });
});
