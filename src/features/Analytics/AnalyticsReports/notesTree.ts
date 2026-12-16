import type { AnalyticsMetricNoteNode } from '@/types/features/analyticsReports';

export const NOTES_MAX_DEPTH = 5;
export const NOTES_FIELD_MAX_LEN = 500;

export function createEmptyNoteNode(): AnalyticsMetricNoteNode {
  return { key: '', value: '', children: [] };
}

export function cloneNotesTree(
  nodes: readonly AnalyticsMetricNoteNode[] | undefined,
): AnalyticsMetricNoteNode[] {
  if (!Array.isArray(nodes)) return [];
  return nodes.map((node) => ({
    key: typeof node.key === 'string' ? node.key : '',
    value: typeof node.value === 'string' ? node.value : '',
    children: cloneNotesTree(node.children),
  }));
}

export function serializeNotesTree(
  nodes: readonly AnalyticsMetricNoteNode[] | undefined,
  depth = 0,
): AnalyticsMetricNoteNode[] {
  if (!Array.isArray(nodes) || depth >= NOTES_MAX_DEPTH) return [];

  const result: AnalyticsMetricNoteNode[] = [];
  for (const node of nodes) {
    const key = (node.key ?? '').trim().slice(0, NOTES_FIELD_MAX_LEN);
    const value = (node.value ?? '').trim().slice(0, NOTES_FIELD_MAX_LEN);
    const children = serializeNotesTree(node.children, depth + 1);
    if (key === '' && value === '' && children.length === 0) continue;
    result.push({ key, value, children });
  }
  return result;
}

export function serializeAllNotes(
  notes: Record<string, AnalyticsMetricNoteNode[]>,
): Record<string, AnalyticsMetricNoteNode[]> {
  const result: Record<string, AnalyticsMetricNoteNode[]> = {};
  for (const [vmId, tree] of Object.entries(notes)) {
    const clean = serializeNotesTree(tree);
    if (clean.length > 0) {
      result[vmId] = clean;
    }
  }
  return result;
}

export function countNotesTreeNodes(
  nodes: readonly AnalyticsMetricNoteNode[] | undefined,
): number {
  if (!Array.isArray(nodes)) return 0;
  let count = 0;
  for (const node of nodes) {
    const hasOwn = (node.key ?? '').trim() !== '' || (node.value ?? '').trim() !== '';
    count += (hasOwn ? 1 : 0) + countNotesTreeNodes(node.children);
  }
  return count;
}
