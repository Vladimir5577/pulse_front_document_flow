'use client';

import React, { useState } from 'react';
import { Button, Dropdown } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { CellsIcon, ArrowRight01Icon } from '@hugeicons/core-free-icons';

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
    <Dropdown>
      <Dropdown.Trigger>
        <Button variant="outline" size="lg" className="h-10 gap-2 bg-background px-4 text-sm">
          <HugeiconsIcon icon={CellsIcon} size={15} strokeWidth={1} className="text-foreground" />
          {selectedBranch}
          <HugeiconsIcon icon={ArrowRight01Icon} size={15} strokeWidth={1} className="text-foreground" />
        </Button>
      </Dropdown.Trigger>
      <Dropdown.Popover placement="bottom end">
        <Dropdown.Menu>
          <Dropdown.Item
            id="branch-all"
            textValue="Все филиалы"
            onAction={() => setSelectedBranch('Все филиалы')}
          >
            Все филиалы
          </Dropdown.Item>
          {branches.map((branch) => (
            <Dropdown.Item
              key={branch}
              id={`branch-${branch}`}
              textValue={branch}
              onAction={() => setSelectedBranch(branch)}
            >
              {branch}
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
