'use client';

import HeaderDashboard from '@/components/HeaderDashboard';
import KanbanDashboard from '@/components/Kanban';
import React from 'react';

export default function Kanban() {
  return (
    <>
      <HeaderDashboard title="Проекты"/>
      <KanbanDashboard />
    </>
  );
}
