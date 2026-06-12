'use client';

import { normalizeAppTheme, parseAppTheme } from '@/lib/theme';
import { useTheme } from 'next-themes';
import { useLayoutEffect } from 'react';

const GLASS_THEME_LINK_ID = 'app-glass-theme';

let glassImportPromise: Promise<void> | undefined;
let cachedGlassHref: string | null = null;

function isGlassThemeActive(theme: string | undefined, resolvedTheme: string | undefined): boolean {
  const activeTheme = normalizeAppTheme(resolvedTheme ?? theme);
  if (parseAppTheme(activeTheme).family === 'glass') {
    return true;
  }

  const domTheme = document.documentElement.getAttribute('data-theme');
  return domTheme === 'glass-light' || domTheme === 'glass-dark';
}

function getStylesheetKey(element: Element): string | null {
  if (element instanceof HTMLLinkElement) {
    return element.href || null;
  }

  if (element instanceof HTMLStyleElement) {
    return element.getAttribute('data-href');
  }

  return null;
}

function snapshotStylesheetKeys(): Set<string> {
  const keys = new Set<string>();

  for (const element of document.querySelectorAll('link[rel="stylesheet"], style[data-href]')) {
    const key = getStylesheetKey(element);
    if (key) {
      keys.add(key);
    }
  }

  return keys;
}

function findNewStylesheet(before: Set<string>): HTMLElement | null {
  for (const element of document.querySelectorAll('link[rel="stylesheet"], style[data-href]')) {
    const key = getStylesheetKey(element);
    if (key && !before.has(key)) {
      return element as HTMLElement;
    }
  }

  for (const element of document.querySelectorAll('style')) {
    if (element.textContent?.includes('--glass-blur')) {
      return element;
    }
  }

  return null;
}

function rememberStylesheetHref(element: HTMLElement): void {
  if (element instanceof HTMLLinkElement) {
    cachedGlassHref = element.href;
    return;
  }

  const dataHref = element.getAttribute('data-href');
  if (dataHref) {
    cachedGlassHref = new URL(dataHref, window.location.href).href;
  }
}

function appendManagedGlassLink(): void {
  if (!cachedGlassHref || document.getElementById(GLASS_THEME_LINK_ID)) {
    return;
  }

  const link = document.createElement('link');
  link.id = GLASS_THEME_LINK_ID;
  link.rel = 'stylesheet';
  link.href = cachedGlassHref;
  document.head.appendChild(link);
}

async function importGlassStyles(): Promise<void> {
  const before = snapshotStylesheetKeys();
  await import('@/styles/themes/glass-overrides.css');

  const injected = findNewStylesheet(before);
  if (!injected) {
    console.error('[GlassThemeStyles] glass-overrides.css was imported but no stylesheet node was found');
    return;
  }

  rememberStylesheetHref(injected);

  if (injected instanceof HTMLStyleElement) {
    if (cachedGlassHref) {
      injected.remove();
      appendManagedGlassLink();
    } else {
      injected.id = GLASS_THEME_LINK_ID;
    }
    return;
  }

  if (!injected.id) {
    injected.id = GLASS_THEME_LINK_ID;
  }
}

async function mountGlassThemeStyles(): Promise<void> {
  if (document.getElementById(GLASS_THEME_LINK_ID)) {
    return;
  }

  if (cachedGlassHref) {
    appendManagedGlassLink();
    return;
  }

  if (!glassImportPromise) {
    glassImportPromise = importGlassStyles().finally(() => {
      glassImportPromise = undefined;
    });
  }

  await glassImportPromise;
}

function unmountGlassThemeStyles(): void {
  document.getElementById(GLASS_THEME_LINK_ID)?.remove();
  glassImportPromise = undefined;
}

export function GlassThemeStyles() {
  const { theme, resolvedTheme } = useTheme();

  useLayoutEffect(() => {
    if (isGlassThemeActive(theme, resolvedTheme)) {
      void mountGlassThemeStyles();
      return;
    }

    unmountGlassThemeStyles();
  }, [theme, resolvedTheme]);

  return null;
}
