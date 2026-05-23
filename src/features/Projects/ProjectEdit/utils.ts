import type { ProjectMember, ProjectUserRef } from '@/types/features/projects';

export function formatPersonName(
  parts: {
    lastname?: string | null;
    firstname?: string | null;
    patronymic?: string | null;
  } | null | undefined,
): string {
  if (!parts) return '—';
  const name = [parts.lastname, parts.firstname, parts.patronymic]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ');
  return name || '—';
}

export function formatProjectMemberName(member: ProjectMember): string {
  return formatPersonName(member);
}

export function formatProjectOwnerName(owner: ProjectUserRef | null): string {
  return formatPersonName(owner);
}
