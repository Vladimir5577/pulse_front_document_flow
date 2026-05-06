'use client';

import React, { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/ui-kit/dropdown-menu';
import { buttonVariants } from '@/ui-kit/button';
import { HugeiconsIcon } from '@hugeicons/react';
import { CellsIcon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { cn } from '@/lib/utils';

const branches = [
  'Донецкий филиал',
  'Мариупольский филиал',
  'Макеевский филиал',
  'Шахтерский филиал',
  'Горловский филиал',
  'Енакиевский филиал',
  'Амвросиевский филиал',
];

export function HeaderBranchesDropdown() {
  const [selectedBranch, setSelectedBranch] = useState('Все филиалы');

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          buttonVariants({ variant: 'outline', size: 'lg' }),
          'h-10 px-4 text-sm gap-2 bg-white'
        )}
      >
        <HugeiconsIcon icon={CellsIcon} size={15} strokeWidth={1} className="text-foreground" />
        {selectedBranch}
        <HugeiconsIcon icon={ArrowRight01Icon} size={15} strokeWidth={1} className="text-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onClick={() => setSelectedBranch('Все филиалы')}>Все филиалы</DropdownMenuItem>
        {branches.map((branch) => (
          <DropdownMenuItem key={branch} onClick={() => setSelectedBranch(branch)}>
            {branch}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
