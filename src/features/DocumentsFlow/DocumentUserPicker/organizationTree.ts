import type { DocumentOrganizationTreeNodeDto } from '@/types/features/documentsFlow';

export type OrgTreeItem = {
  id: string;
  name: string;
  type?: DocumentOrganizationTreeNodeDto['type'];
  children?: OrgTreeItem[];
};

export function mapOrganizationTreeToItems(
  nodes: DocumentOrganizationTreeNodeDto[],
): OrgTreeItem[] {
  return nodes.map((node) => ({
    id: String(node.id),
    name: node.name,
    type: node.type ?? undefined,
    children:
      node.children && node.children.length > 0
        ? mapOrganizationTreeToItems(node.children)
        : undefined,
  }));
}

export function findFirstOrgTreeItemId(items: OrgTreeItem[]): string | null {
  if (items.length === 0) return null;
  return items[0].id;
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
