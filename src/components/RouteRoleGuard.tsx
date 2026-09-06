'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { resolveRequiredRolesForPath } from '@/features/NavItems';
import { useAppSelector } from '@/redux/hooks';

/**
 * Клиентский гард раздела по ролям из NavItems (FE-15).
 *
 * Это не замена серверной проверке — бэкенд свои ручки закрывает сам
 * (`#[IsGranted]`). Гард нужен, чтобы сотрудник без роли не получал экран с
 * запросами к API по прямой ссылке и видел внятный ответ вместо пустых виджетов.
 */
export function RouteRoleGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const user = useAppSelector((state) => state.auth.user);
  const requiredRoles = resolveRequiredRolesForPath(pathname);

  // Профиль ещё не загружен — AuthProvider покажет спиннер/логин сам.
  if (!user || !requiredRoles) {
    return children;
  }

  const allowed = requiredRoles.some((role) => user.roles?.includes(role));
  if (!allowed) {
    return (
      <div className="p-4 text-sm text-danger" role="alert">
        Недостаточно прав для просмотра этого раздела.
      </div>
    );
  }

  return children;
}
