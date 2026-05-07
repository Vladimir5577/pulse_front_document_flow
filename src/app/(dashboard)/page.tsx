'use client';

import { Card, CardContent, CardHeader } from '@/ui-kit/card';
import React from 'react';

export default function Dashboard() {
  return (
    <div className="p-7">
      <Card className="w-xl backdrop-blur-md border rounded-xl shadow-sm">
        <CardHeader className="text-xl">
          Добро пожаловать
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center p-4">
            <h1 className="text-4xl font-bold mb-4 text-center">Добро пожаловать на Корпоративный портал!</h1>
            <p className="text-lg mb-8 text-center">Вы успешно авторизованы.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
