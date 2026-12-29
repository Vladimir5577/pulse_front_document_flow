import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';

import { PdfPreviewBody } from '@/components/DialogPdfPreview';
import { fetchAuthedBlob } from '@/lib/download';
import { parseXlsxSheets } from '@/lib/parsers/parseXlsx';
import { XlsxPreviewBody } from './index';

vi.mock('@/redux/hooks', () => ({ useAppSelector: () => 'access' }));
vi.mock('@/lib/download', () => ({ fetchAuthedBlob: vi.fn() }));
vi.mock('@/lib/parsers/parseXlsx', () => ({ parseXlsxSheets: vi.fn() }));
vi.mock('@/components/DialogFilesPreviewer/PreviewModalShell', () => ({}));
vi.mock('@heroui/react', () => ({
  Button: ({ children, onPress }: { children: string; onPress: () => void }) => (
    <button onClick={onPress}>{children}</button>
  ),
  Spinner: () => null,
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([PdfPreviewBody, XlsxPreviewBody])('cancels a pending preview when closed', async (Preview) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const root = createRoot(document.createElement('div'));
  vi.mocked(fetchAuthedBlob).mockReturnValueOnce(new Promise(() => {}));
  const props = { filename: 'fixture', url: '/file', onPrintReady: vi.fn() };
  await act(async () => root.render(<Preview {...props} isOpen />));
  const signal = vi.mocked(fetchAuthedBlob).mock.calls.at(-1)?.[1];
  expect(signal?.aborted).toBe(false);
  await act(async () => root.render(<Preview {...props} isOpen={false} />));
  expect(signal?.aborted).toBe(true);
  expect(props.onPrintReady).toHaveBeenLastCalledWith(null);
  await act(async () => root.unmount());
});

it('prints the whole preview even before the remaining rows reach the screen', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('requestAnimationFrame', vi.fn().mockReturnValue(7));
  const cancel = vi.fn();
  vi.stubGlobal('cancelAnimationFrame', cancel);
  const host = document.createElement('div');
  const root = createRoot(host);
  const popup = { document: document.implementation.createHTMLDocument(), focus: vi.fn(), print: vi.fn() };
  vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
  const ready = vi.fn();
  const rows = Array.from({ length: 180 }, (_, i) => [String(i + 1)]);
  vi.mocked(parseXlsxSheets).mockResolvedValueOnce([{ name: 'A', rows, totalRows: rows.length }]);
  try {
    await act(async () => root.render(
      <XlsxPreviewBody filename="fixture.xlsx" isOpen blob={new Blob()} onPrintReady={ready} />,
    ));
    expect(host.querySelectorAll('td').length).toBeLessThan(rows.length);
    ready.mock.calls.at(-1)?.[0]();
    expect(cancel).toHaveBeenCalledWith(7);
    expect(popup.document.querySelectorAll('td')).toHaveLength(rows.length);
    expect(popup.document.querySelector('tbody tr:last-child td')?.textContent).toBe('180');
  } finally {
    await act(async () => root.unmount());
  }
});

it('keeps blank cells, prints the active sheet and treats values as text', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  const root = createRoot(host);
  const print = vi.fn();
  const popup = { document: document.implementation.createHTMLDocument(), focus: vi.fn(), print };
  vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
  const ready = vi.fn();
  vi.mocked(parseXlsxSheets).mockResolvedValueOnce([
    { name: 'A', rows: [['1', '2'], ['3']], totalRows: 2001 },
    { name: 'B', rows: [['<b>text</b>']], totalRows: 1 },
  ]);
  try {
    await act(async () => root.render(
      <XlsxPreviewBody filename="fixture.xlsx" isOpen blob={new Blob()} onPrintReady={ready} />,
    ));
    expect(host.textContent).toContain('2000 строк из 2001');
    expect(Array.from(host.querySelectorAll('tbody td'), el => el.textContent)).toEqual(['1', '2', '3', '']);
    await act(async () => host.querySelectorAll('button')[1].click());
    expect(host.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(host.querySelector('tbody b')).toBeNull();
    ready.mock.calls.at(-1)?.[0]();
    expect(print).toHaveBeenCalledOnce();
    expect(popup.document.querySelector('td')?.textContent).toBe('<b>text</b>');
    expect(popup.document.querySelector('b')).toBeNull();
  } finally {
    await act(async () => root.unmount());
  }
  expect(ready).toHaveBeenLastCalledWith(null);
});
