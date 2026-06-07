'use client';

import { Card } from '@heroui/react';
import Link from 'next/link';
import React from 'react';

export default function Dashboard() {
  return (
    <>
      <div className="p-2 md:p-7">
        <Card className="max-w-full w-xl">
          <Card.Content>
            <div className="flex flex-col items-center justify-center p-4">
              <h1 className="mb-4 text-center text-xl font-bold">
                Добро пожаловать на <br />
                Корпоративный портал!
              </h1>
              <p className="text-md mb-8 text-center">Вы успешно авторизованы.</p>
              <div className="flex flex-col items-center justify-center gap-2 p-4">
                <Link href="/analytics-finance" className="text-accent underline-offset-2 hover:underline">
                  Аналитика финансов
                </Link>
                <Link href="/analytics-employees" className="text-accent underline-offset-2 hover:underline">
                  Аналитика кадров
                </Link>
                <Link href="/analytics-appeals" className="text-accent underline-offset-2 hover:underline">
                  Аналитика обращений
                </Link>
                <Link href="/analytics-tko" className="text-accent underline-offset-2 hover:underline">
                  Аналитика ТКО
                </Link>
              </div>
            </div>
          </Card.Content>
        </Card>
      </div>
    </>
  );
}
