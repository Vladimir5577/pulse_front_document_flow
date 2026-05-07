'use client';

import { Card, CardContent } from '@/ui-kit/card';
import React from 'react';
import HeaderDashboard from '@/components/HeaderDashboard';

export default function Dashboard() {
  return (
    <>
      <HeaderDashboard title="Добро пожаловать"/>
      <div className="p-2 md:p-7">
        <Card className="w-xl max-w-full">
          <CardContent>
            <div className="flex flex-col items-center justify-center p-4">
              <h1 className="text-xl font-bold mb-4 text-center">Добро пожаловать на <br/>Корпоративный портал!</h1>
              <p className="text-md mb-8 text-center">Вы успешно авторизованы.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
