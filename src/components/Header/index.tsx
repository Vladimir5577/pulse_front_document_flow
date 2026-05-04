'use client';

import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { selectUserLoading, selectUserSlice } from '@/redux/auth/authSelector';
import { Link } from '@/ui-kit/link';
import Image from 'next/image';
import { Switch } from '@/ui-kit/switch';
import { Button } from '@/ui-kit/button';
import { useTheme } from 'next-themes';
import { useAccessibility } from '@/providers/AccessibilityProvider';

import { HugeiconsIcon } from '@hugeicons/react';
import { Sun01Icon } from '@hugeicons/core-free-icons';


export default function Index() {

  const meUser = useSelector(selectUserSlice);
  const isUserLoading = useSelector(selectUserLoading);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);
  
  const { isLargeText, toggleLargeText } = useAccessibility();
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <>
      {!meUser && !isUserLoading ?
        <header className="border-b border-gray-300 dark:border-gray-700 p-4 fixed w-full z-10 top-0">
          <nav className="container gap-5 mx-auto flex justify-between items-center">
            <Link href="/">
              <Image src="/logo-horizontal-main.svg"
                loading="eager"
                width={225} height={26}
                alt="Донснабкомплект" />
            </Link>
            <ul className="flex items-center space-x-4 text-sm">
              <li title="Переключатель темы: светлая/темная">
                {mounted && (
                  <div className="flex items-center space-x-1">
                    <HugeiconsIcon icon={Sun01Icon} />
                    <Switch
                      checked={resolvedTheme === 'light'}
                      onCheckedChange={(checked) =>
                        setTheme(checked ? 'light' : 'dark')
                      }
                    />
                  </div>
                )}
              </li>
              <li title="Переключатель режима для слабовидящих">
                <Button variant="ghost" size="lg" onClick={toggleLargeText} aria-pressed={isLargeText}>
                  {isLargeText ? 'A-' : 'A+'}
                </Button>
              </li>
              <li>
                <Link className="text-md" prefetch={false} href="/about">О&nbsp;нас</Link>
              </li>
            </ul>
          </nav>
        </header> : <></>}
    </>
  );
}
