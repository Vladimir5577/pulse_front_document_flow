'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { selectUserSlice } from '@/redux/auth/authSelector';
import { Navbar } from '@heroui-pro/react/navbar';
import { Button, Switch } from '@heroui/react';
import { useTheme } from 'next-themes';
import { useAccessibility } from '@/providers/AccessibilityProvider';
import { HugeiconsIcon } from '@hugeicons/react';
import { Sun01Icon } from '@hugeicons/core-free-icons';

export default function Header() {
  const meUser = useSelector(selectUserSlice);
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const { isLargeText, toggleLargeText } = useAccessibility();
  const { resolvedTheme, setTheme } = useTheme();

  if (meUser) {
    return null;
  }

  return (
    <Navbar
      navigate={(href) => {
        router.push(href);
      }}
      maxWidth="full"
      position="sticky"
      className="top-0 z-10 w-full border-b border-divider bg-background/90 backdrop-blur-md supports-[backdrop-filter]:bg-background/70"
    >
      <Navbar.Header>
        <Navbar.Content className="container mx-auto flex flex-wrap items-center justify-between gap-4 px-4 py-3">
          <Navbar.Brand className="min-w-0 shrink">
            <Link href="/" className="inline-flex max-w-[min(100%,225px)] items-center">
              <Image
                src="/logo-horizontal-main.svg"
                loading="eager"
                width={225}
                height={26}
                alt="Донснабкомплект"
                className="h-auto w-full"
              />
            </Link>
          </Navbar.Brand>

          <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 text-sm">
            {mounted ? (
              <div
                className="flex items-center gap-2"
                title="Переключатель темы: светлая/темная"
              >
                <HugeiconsIcon icon={Sun01Icon} className="size-[18px] text-foreground" aria-hidden />
                <Switch
                  aria-label="Переключатель темы: светлая или тёмная"
                  isSelected={resolvedTheme === 'light'}
                  onChange={(selected) => setTheme(selected ? 'light' : 'dark')}
                >
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch>
              </div>
            ) : null}

            <Button variant="ghost" size="lg" onPress={toggleLargeText} aria-pressed={isLargeText}>
              {isLargeText ? 'A-' : 'A+'}
            </Button>

            <Navbar.Item href="/about" className="text-sm font-medium">
              О&nbsp;нас
            </Navbar.Item>
          </div>
        </Navbar.Content>
      </Navbar.Header>
    </Navbar>
  );
}
