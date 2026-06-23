'use client';

import { Card } from '@heroui/react';
import Link from 'next/link';
import React from 'react';
import { useAppSelector } from '@/redux/hooks';

const ANALYTICS_ROLES = ['ROLE_ANALYTIC', 'ROLE_ADMIN'];

export default function Dashboard() {
  const userRoles = useAppSelector((state) => state.auth.user?.roles) ?? [];
  const canViewAnalytics = ANALYTICS_ROLES.some((role) => userRoles.includes(role));

  return (
    <main className="box-border flex w-full justify-center px-4 py-6 sm:px-6 sm:py-10">
      <Card className="w-full max-w-xl shrink-0 rounded-xl">
          <Card.Content>
            <div className="flex flex-col items-center justify-center p-4">
              <h1 className="mb-4 text-center text-xl font-bold">
                Добро пожаловать на <br />
                Корпоративный портал!
              </h1>
              <p className="text-md mb-8 text-center">Вы успешно авторизованы.</p>
              {canViewAnalytics ? (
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
              ) : null}
            </div>
          </Card.Content>
      </Card>
    </main>
  );
}
