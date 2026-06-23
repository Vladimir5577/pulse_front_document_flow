import type { DocumentTypeDto } from '@/types/features/documentsFlow';

import { DOCUMENT_STATUS_COMPLETED_ACCENT } from '../DocumentDetail/documentStatusColors';

export type DocumentTypeGroupId =
  | 'regulatory'
  | 'contractual'
  | 'internal'
  | 'reference'
  | 'regulations'
  | 'other';

export interface DocumentTypeGroupConfig {
  id: DocumentTypeGroupId;
  title: string;
  color: string;
  typeNames: readonly string[];
}

export const DOCUMENT_TYPE_GROUPS: readonly DocumentTypeGroupConfig[] = [
  {
    id: 'regulatory',
    title: 'Распорядительные',
    color: 'var(--color-accent)',
    typeNames: ['Приказ', 'Протокол', 'Распоряжение', 'Решение'],
  },
  {
    id: 'contractual',
    title: 'Договорные',
    color: 'var(--color-warning)',
    typeNames: ['Договор', 'Письмо'],
  },
  {
    id: 'internal',
    title: 'Внутренние',
    color: DOCUMENT_STATUS_COMPLETED_ACCENT,
    typeNames: ['Докладная записка', 'Служебная записка'],
  },
  {
    id: 'reference',
    title: 'Справочные',
    color: 'var(--muted)',
    typeNames: ['Акт', 'Заявление', 'Справка'],
  },
  {
    id: 'regulations',
    title: 'Регламенты',
    color: 'var(--color-success)',
    typeNames: ['Инструкция', 'План', 'Положение'],
  },
  {
    id: 'other',
    title: 'Прочие',
    color: 'var(--surface-foreground)',
    typeNames: ['Отчет'],
  },
] as const;

const OTHER_GROUP = DOCUMENT_TYPE_GROUPS.find((group) => group.id === 'other')!;

const TYPE_NAME_TO_COLOR = new Map<string, string>(
  DOCUMENT_TYPE_GROUPS.flatMap((group) =>
    group.typeNames.map((name) => [name, group.color] as const),
  ),
);

export function getDocumentTypeGroupColor(typeName?: string | null): string {
  if (!typeName) return OTHER_GROUP.color;
  return TYPE_NAME_TO_COLOR.get(typeName) ?? OTHER_GROUP.color;
}

export interface GroupedDocumentTypes {
  group: DocumentTypeGroupConfig;
  types: DocumentTypeDto[];
}

export function groupDocumentTypes(types: DocumentTypeDto[]): GroupedDocumentTypes[] {
  const typeByName = new Map(types.map((type) => [type.name, type]));
  const assignedIds = new Set<number>();
  const grouped: GroupedDocumentTypes[] = [];

  for (const group of DOCUMENT_TYPE_GROUPS) {
    const groupTypes = group.typeNames.flatMap((name) => {
      const type = typeByName.get(name);
      if (!type || assignedIds.has(type.id)) {
        return [];
      }

      assignedIds.add(type.id);
      return [type];
    });

    if (groupTypes.length > 0) {
      grouped.push({ group, types: groupTypes });
    }
  }

  const unassignedTypes = types.filter((type) => !assignedIds.has(type.id));
  if (unassignedTypes.length === 0) {
    return grouped;
  }

  const otherGroup = grouped.find((item) => item.group.id === 'other');
  if (otherGroup) {
    otherGroup.types.push(...unassignedTypes);
    return grouped;
  }

  return [...grouped, { group: OTHER_GROUP, types: unassignedTypes }];
}
