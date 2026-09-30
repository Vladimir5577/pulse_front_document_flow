'use client';

import { Button } from '@heroui/react';
import { useRouter } from 'next/navigation';

import {
  PURCHASE_ADMIN_LINKS,
  PURCHASE_NAV_LINK_CLASS,
} from '../constants';
import { usePurchaseAccess } from '../hooks/usePurchaseAccess';

/** Верхние ссылки модуля закупок — как ADMIN_LINKS в /inventory. */
export function PurchaseAdminNav() {
  const router = useRouter();
  const { can, isAdmin } = usePurchaseAccess();
  const links = PURCHASE_ADMIN_LINKS.filter((link) =>
    link.adminOnly ? isAdmin : link.capability !== undefined && can(link.capability),
  );

  if (links.length === 0) {
    return null;
  }

  return (
    <nav className="mb-3 flex flex-wrap gap-1" aria-label="Закупки">
      {links.map((link) => (
        <Button
          key={link.href}
          size="sm"
          variant="ghost"
          className={PURCHASE_NAV_LINK_CLASS}
          onPress={() => router.push(link.href)}
        >
          {link.label}
        </Button>
      ))}
    </nav>
  );
}
