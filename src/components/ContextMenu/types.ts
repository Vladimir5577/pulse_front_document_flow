import type { ComponentType } from 'react';

export type ContextMenuSection = 'primary' | 'domain' | 'secondary' | 'danger';

export type ContextMenuAnchorRect = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

export type ContextMenuAction = {
  id: string;
  label: string;
  description?: string;
  icon?: ComponentType<{ className?: string }>;
  variant?: 'default' | 'danger';
  disabled?: boolean;
  section?: ContextMenuSection;
  onSelect: () => void | Promise<void>;
};

export type ContextMenuChipColor = 'accent' | 'default' | 'success' | 'warning' | 'danger';

export type ContextMenuChip = {
  id: string;
  label: string;
  color?: ContextMenuChipColor;
  className?: string;
  isActive?: boolean;
  disabled?: boolean;
  onSelect: () => void | Promise<void>;
};

export type ContextMenuChipGroup = {
  id: string;
  label: string;
  items: ContextMenuChip[];
};
