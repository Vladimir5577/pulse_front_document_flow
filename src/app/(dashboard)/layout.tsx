import { AppSidebar } from '@/components/AppSidebar';
import { SidebarInset } from '@/ui-kit/sidebar';
import React from 'react';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="
      min-h-screen w-full bg-repeat
      bg-blend-soft-light
      bg-[url('/dashboard-background.png'),linear-gradient(75deg,#b1d3e6,#697a91)]
      dark:bg-[linear-gradient(135deg,#162731,#141e2d),url('/dashboard-background.png')]
    ">
      <AppSidebar>
        <SidebarInset>
          {children}
        </SidebarInset>
      </AppSidebar>
    </div>
  );
}