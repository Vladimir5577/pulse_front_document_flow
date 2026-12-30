'use client';

import { TkoMachineryVehiclesTab } from '@/features/TkoFill/TkoMachineryVehiclesTab';

export default function TkoFillMachineryPage() {
  return (
    <div className="app-scrollbar min-h-0 flex-1 overflow-y-auto pe-1">
      <TkoMachineryVehiclesTab />
    </div>
  );
}
