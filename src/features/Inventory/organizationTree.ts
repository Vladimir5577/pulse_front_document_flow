import type { InventoryOrganizationOption } from '@/types/features/inventory';

export type OrgTreeItem = {
  id: string;
  name: string;
  children?: OrgTreeItem[];
};

/**
 * Бэкенд отдаёт плоский список с parentId, дерево собираем здесь.
 *
 * Корнем считается узел без родителя либо тот, чей родитель в выдачу не попал:
 * пользователю видно только его поддерево, и настоящая головная организация
 * в списке может отсутствовать.
 */
export function buildOrgTree(options: InventoryOrganizationOption[]): OrgTreeItem[] {
  const byId = new Map<number, OrgTreeItem>();
  for (const option of options) {
    byId.set(option.id, { id: String(option.id), name: option.name });
  }

  const roots: OrgTreeItem[] = [];
  for (const option of options) {
    const node = byId.get(option.id);
    if (!node) continue;

    const parent = option.parentId != null ? byId.get(option.parentId) : undefined;
    if (parent) {
      (parent.children ??= []).push(node);
    } else {
      roots.push(node);
    }
  }

  const sortByName = (nodes: OrgTreeItem[]): void => {
    nodes.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    for (const node of nodes) {
      if (node.children) sortByName(node.children);
    }
  };
  sortByName(roots);

  return roots;
}

export function collectExpandableOrgKeys(items: OrgTreeItem[]): string[] {
  const keys: string[] = [];

  const walk = (nodes: OrgTreeItem[]) => {
    for (const node of nodes) {
      if (node.children && node.children.length > 0) {
        keys.push(node.id);
        walk(node.children);
      }
    }
  };

  walk(items);
  return keys;
}

/** Путь по дереву — им подписываются поля выбора и колонки таблиц. */
export function findOrganizationPath(
  options: InventoryOrganizationOption[],
  id: string,
): string | null {
  const found = options.find((option) => String(option.id) === id);
  return found ? (found.path ?? found.name) : null;
}
