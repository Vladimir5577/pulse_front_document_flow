import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import { DocumentFileSignDialog } from './DocumentFileSignDialog';

const { dispatch, getDocument, sign } = vi.hoisted(() => ({
  dispatch: vi.fn().mockResolvedValue([]),
  getDocument: vi.fn(),
  sign: vi.fn(),
}));
vi.mock('@/redux/hooks', () => ({ useAppDispatch: () => dispatch }));
vi.mock('@/lib/download', () => ({
  fetchAuthedBlob: async () => ({ arrayBuffer: async () => new ArrayBuffer(1) }),
}));
vi.mock('@/features/DocumentsFlow/documentAttachmentUtils', () => ({ signedAttachmentPath: () => '/signed' }));
vi.mock('@/redux/documentsFlow/documentsFlowThunkAttachments', () => ({
  confirmAttachmentSignPassword: vi.fn(),
  fetchAttachmentSignatures: vi.fn(),
  signAttachment: sign,
}));
vi.mock('./documentDetailUtils', () => ({ formatDateTime: vi.fn() }));
vi.mock('pdfjs-dist', () => ({ GlobalWorkerOptions: {}, getDocument }));
vi.mock('@heroui/react', () => ({
  Modal: {
    Backdrop: ({ children }: { children: ReactNode }) => children,
    Container: 'div', Dialog: 'div', CloseTrigger: () => null, Body: 'div',
    Header: 'div', Heading: 'h1', Footer: 'div',
  },
  Button: ({ children }: { children: ReactNode }) => <button>{children}</button>,
  Spinner: () => null,
  TextField: ({ children }: { children: ReactNode }) => children,
  Label: 'label', Input: 'input',
}));

it('renders only ready visible pages and cancels abandoned work without a stale stamp target', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  const root = createRoot(host);
  const slots: Element[] = [];
  const disconnect = vi.fn();
  const cancel = vi.fn();
  const destroy = vi.fn();
  const complete = Promise.withResolvers<void>();
  const pending = { cancel, promise: complete.promise };
  const render = vi.fn().mockReturnValueOnce(pending).mockReturnValue({ cancel, promise: Promise.resolve() });
  const pages = [1, 2].map(pageNumber => ({
    pageNumber, cleanup: vi.fn(), render,
    getViewport: ({ scale }: { scale: number }) => ({ width: 200 * scale, height: pageNumber * 200 * scale }),
  }));
  getDocument.mockReturnValue({
    destroy,
    promise: Promise.resolve({ numPages: 2, getPage: async (n: number) => pages[n - 1] }),
  });
  let visibility!: (changes: { target: Element; isIntersecting: boolean }[]) => void;
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: typeof visibility) { visibility = callback; }
    observe(target: Element) { slots.push(target); }
    disconnect = disconnect;
  });
  try {
    await act(async () => root.render(
      <DocumentFileSignDialog documentId={1} fileId={7} filename="test.pdf" isOpen onOpenChange={vi.fn()} />,
    ));
    const input = host.querySelector('input')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'test');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => host.querySelector('form')!.requestSubmit());
    await vi.waitFor(() => expect(slots).toHaveLength(2));
    expect(render).not.toHaveBeenCalled();
    await act(async () => visibility([{ target: slots[0], isIntersecting: true }]));
    expect(render).toHaveBeenCalledOnce();
    expect(host.querySelector('canvas')).toBeNull();
    await act(async () => visibility([
      { target: slots[0], isIntersecting: false },
      { target: slots[1], isIntersecting: true },
    ]));
    expect(cancel).toHaveBeenCalledOnce();
    expect(pages[0].cleanup).toHaveBeenCalledOnce();
    await act(async () => complete.resolve());
    expect(host.querySelectorAll('canvas')).toHaveLength(1);
    const canvas = host.querySelector('canvas')!;
    expect(canvas.dataset.page).toBe('2');
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 10, 200, 400));
    await act(async () => { canvas.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 120, clientY: 110 })); });
    expect(sign).toHaveBeenCalledWith(1, 7, { page: 2, x: 0.5, y: 0.25, password: 'test' });
    expect(disconnect).toHaveBeenCalled();
    expect(destroy).toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
