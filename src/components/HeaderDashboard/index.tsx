'use client';

import React from 'react';

interface HeaderDashboardProps {
  title: string;
}

export default function HeaderDashboard({ title }: HeaderDashboardProps) {
  return (
    <div className="sticky top-0 z-10 p-4 backdrop-blur-lg bg-sidebar border-b border-sidebar-border">
      <h1 className="text-sm font-bold text-sidebar-foreground">{title}</h1>
    </div>
  );
}
