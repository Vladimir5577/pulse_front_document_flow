'use client';

import { BackLink } from '@/components/BackLink';
import { WarehouseImportForm } from '@/features/Warehouse/WarehouseImportForm';

export default function WarehouseImportPage() {
  return (
    <div className="flex flex-col gap-4 p-2 md:p-6">
      <BackLink href="/warehouse" title="К инвентаризации" />
      <WarehouseImportForm />
    </div>
  );
}
