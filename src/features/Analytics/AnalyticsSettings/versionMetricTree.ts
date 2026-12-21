export interface DraftMetricRow {
  metricId: number;
  businessKey: string;
  name: string;
  unit: string;
  type: string;
  category: string | null;
  categoryLabel: string | null;
  isActive: boolean;
  isRequired: boolean;
  parentMetricId: number | null;
  hasReportValues: boolean;
}

/** Возвращает множество всех потомков узла `rootId` (для защиты от циклов). */
export function getDescendantIds(rows: readonly DraftMetricRow[], rootId: number): Set<number> {
  const result = new Set<number>();
  const walk = (parentId: number) => {
    for (const row of rows) {
      if (row.parentMetricId === parentId && !result.has(row.metricId)) {
        result.add(row.metricId);
        walk(row.metricId);
      }
    }
  };
  walk(rootId);
  return result;
}

/** Вычисляет глубину вложенности каждого узла в один проход (устойчиво к циклам). */
export function calcDepths(rows: readonly DraftMetricRow[]): Map<number, number> {
  const byId = new Map<number, DraftMetricRow>();
  for (const row of rows) {
    byId.set(row.metricId, row);
  }

  const depths = new Map<number, number>();

  const resolve = (id: number, path: Set<number>): number => {
    const cached = depths.get(id);
    if (cached !== undefined) return cached;
    if (path.has(id)) return 0;

    const row = byId.get(id);
    if (!row || row.parentMetricId === null || !byId.has(row.parentMetricId)) {
      depths.set(id, 0);
      return 0;
    }

    path.add(id);
    const depth = 1 + resolve(row.parentMetricId, path);
    depths.set(id, depth);
    return depth;
  };

  for (const row of rows) {
    resolve(row.metricId, new Set());
  }

  return depths;
}

/**
 * Упорядочивает строки в DFS-порядке (родитель → дети с сохранением взаимного порядка сиблингов),
 * зеркально `VersionMetricTreeBuilder::flatten` на бэкенде.
 */
export function flattenDraftRows(rows: readonly DraftMetricRow[]): DraftMetricRow[] {
  const byId = new Set(rows.map((r) => r.metricId));
  const childrenByParent = new Map<number, DraftMetricRow[]>();

  for (const row of rows) {
    const parentKey =
      row.parentMetricId !== null && byId.has(row.parentMetricId) ? row.parentMetricId : 0;
    const bucket = childrenByParent.get(parentKey);
    if (bucket) {
      bucket.push(row);
    } else {
      childrenByParent.set(parentKey, [row]);
    }
  }

  const result: DraftMetricRow[] = [];
  const visited = new Set<number>();

  const walk = (parentKey: number) => {
    const bucket = childrenByParent.get(parentKey);
    if (!bucket) return;
    for (const row of bucket) {
      if (visited.has(row.metricId)) continue;
      visited.add(row.metricId);
      result.push(row);
      walk(row.metricId);
    }
  };

  walk(0);

  for (const row of rows) {
    if (!visited.has(row.metricId)) {
      visited.add(row.metricId);
      result.push(row);
    }
  }

  return result;
}
