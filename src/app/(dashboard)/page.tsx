'use client';

import { Card } from '@heroui/react';
import React from 'react';
import HeaderDashboard from '@/components/HeaderDashboard';

export default function Dashboard() {
  return (
    <>
      <HeaderDashboard backLinkTitle="Добро пожаловать" />
      <div className="p-2 md:p-7">
        <Card className="max-w-full w-xl">
          <Card.Content>
            <div className="flex flex-col items-center justify-center p-4">
              <h1 className="mb-4 text-center text-xl font-bold">
                Добро пожаловать на <br />
                Корпоративный портал!
              </h1>
              <p className="text-md mb-8 text-center">Вы успешно авторизованы.</p>
            </div>
          </Card.Content>
        </Card>
      </div>
    </>
  );
}
