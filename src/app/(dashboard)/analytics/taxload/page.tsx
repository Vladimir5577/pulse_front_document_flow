"use client";

import HeaderDashboard from "@/components/HeaderDashboard";
import React from "react";
// import AnalyticsTaxLoad from "@/components/Analytics/AnalyticsTaxLoad";
import AnalyticsTaxLoad from "@/components/Analytics/AnayiticsTaxLoad";

export default function AnalyticsTaxLoadPage() {
  return (
    <>
      <HeaderDashboard title="Налоговая нагрузка" />
      <div className="p-2 md:p-7 max-w-[1300px]">
        <AnalyticsTaxLoad />
      </div>
    </>
  );
}
