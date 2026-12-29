import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import type { PurchaseDetail } from '@/types/features/purchases';
import { PurchaseDecisionModal } from './index';

vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
vi.mock('@/components/Dialog', () => ({ useConfirm: vi.fn(), usePrompt: vi.fn() }));
vi.mock('@/components/Toast', () => ({ toast: { success: vi.fn() } }));
vi.mock('@/components/WikiText', () => ({ WikiText: () => null }));
vi.mock('@/redux/hooks', () => ({
  useAppDispatch: () => dispatch,
  useAppSelector: (select: (state: object) => unknown) => select({ purchases: { decisionWindow: cards, decisionQueueError: indexFailed } }),
}));
vi.mock('@/redux/purchases/purchasesThunk', () => ({
  fetchPurchaseDecisionWindow: (ids: number[], signal: AbortSignal) => ({ ids, signal }),
  fetchPurchaseDecisionRequired: (options: object) => options,
}));
vi.mock('@/redux/purchases/purchaseApproversThunk', () => ({ fetchPurchaseApprovers: vi.fn() }));
vi.mock('@/features/Purchases/PurchaseDetail/FilePreview', () => ({ FilePreview: () => null }));
vi.mock('../ContractConfirmedPickerModal', () => ({
  ContractConfirmedPickerModal: ({ isOpen, purchaseId }: { isOpen: boolean; purchaseId: number }) =>
    isOpen ? <div data-picker={purchaseId} /> : null,
}));
vi.mock('./ContractFileStep', () => ({
  ContractFileStep: ({ onPickExisting, onAddFiles, pendingFiles }: {
    onPickExisting: () => void; onAddFiles: (files: File[]) => void; pendingFiles: File[];
  }) => <>
    <button data-open-picker onClick={onPickExisting}>Выбрать</button>
    <button data-file onClick={() => onAddFiles([new File(['1'], 'draft.pdf')])}>{pendingFiles[0]?.name}</button>
  </>,
}));
vi.mock('./ContractReviewStep', () => ({ ContractReviewStep: () => null }));
vi.mock('./TriageStep', () => ({
  TriageStep: ({ assignments, onToggle }: {
    assignments: Record<number, number[]>; onToggle: (stage: number, user: number) => void;
  }) => <button data-assignee onClick={() => onToggle(1, 91)}>{assignments[1]?.[0]}</button>,
}));
vi.mock('./Items', async (importOriginal) => {
  const { useItemDraft } = await importOriginal<typeof import('./Items')>();
  return {
    useItemDraft,
    Items: ({ items, setItems }: ReturnType<typeof useItemDraft>) => (
      <button data-draft onClick={() => setItems({ 1: { ...items[1], quantity: '12', price: '34' } })}>
        {items[1]?.quantity}/{items[1]?.price}
      </button>
    ),
  };
});
vi.mock('./BindingDocuments', () => ({ usePurchaseBindings: () => ({}), purchaseNothingToBuy: () => false }));
vi.mock('@heroui/react', () => ({
  Modal: {
    Backdrop: ({ children }: { children: ReactNode }) => children,
    Container: 'div', Dialog: 'div', CloseTrigger: () => null, Header: 'div', Heading: 'h1',
    Body: ({ children }: { children: ReactNode }) => children,
  },
  Button: ({ isDisabled, onPress, 'aria-label': label, children }: {
    isDisabled: boolean; onPress: () => void; 'aria-label': string; children: ReactNode;
  }) => <button disabled={isDisabled} onClick={onPress}>{label ?? children}</button>,
  Spinner: () => null,
}));

const dispatch = vi.fn().mockResolvedValue([]);
const cards: PurchaseDetail[] = [];
let indexFailed = false;

it.each([
  ['index', 'TRIAGE'], ['index', 'SIGN_OFF'], ['window', 'TRIAGE'], ['window', 'SIGN_OFF'],
])('keeps drafts but blocks decisions until a failed %s refresh recovers on %s', async (failure, step) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const card = (id: number) => ({
    id, title: String(id), organization: {}, files: [], route: {}, items: [{ id: 1, quantity: '2', estimatedPrice: '3' }],
    actions: { activeTaskId: id, canApproveTask: true },
    stages: [{ purpose: { value: step }, tasks: [{ id, requiresFileType: 'CONTRACT' }] }],
  } as unknown as PurchaseDetail);
  const render = (id: number, isLoading = false) => act(async () => {
    root.render(<PurchaseDecisionModal isOpen queue={[{ id, pay: false }]} isLoading={isLoading}
      onOpenChange={vi.fn()} onDecided={vi.fn()} />);
  });
  const click = (selector: string) => act(async () => container.querySelector<HTMLButtonElement>(selector)!.click());
  const field = step === 'TRIAGE' ? 'assignee' : 'file';
  const action = step === 'TRIAGE' ? 'Отправить дальше' : 'Согласовать';
  const draft = () => ['draft', field].map((name) => container.querySelector('[data-' + name + ']')?.textContent);
  const edits = ['12/34', step === 'TRIAGE' ? '91' : 'draft.pdf'];
  cards.push(card(1));
  try {
    await render(1);
    await click('[data-draft]');
    await click('[data-' + field + ']');
    expect(draft()).toEqual(edits);
    if (failure === 'index') indexFailed = true;
    else dispatch.mockRejectedValueOnce(new Error('503'));
    await render(1);
    expect(container.textContent).not.toContain(action);
    const delayed = Promise.withResolvers<unknown>();
    if (failure === 'window') dispatch.mockReturnValueOnce(delayed.promise);
    await click('[role=alert] button');
    if (failure === 'index') {
      indexFailed = false;
      await render(1, true);
      dispatch.mockReturnValueOnce(delayed.promise);
      await render(1);
    }
    expect(container.textContent).not.toContain(action);
    cards[0] = card(1);
    await act(async () => delayed.resolve([]));
    expect(container.textContent).toContain(action);
    expect(draft()).toEqual(edits);
    cards[0] = card(2);
    await render(2);
    expect(draft()).toEqual(['2/3', '']);
  } finally {
    indexFailed = false;
    cards.length = 0;
    dispatch.mockReset().mockResolvedValue([]);
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

it('retries the index without closing on an error or exposing a stale purchase', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const close = vi.fn();
  indexFailed = true;
  try {
    for (const queue of [[], [{ id: 12, title: 'stale', items: [] } as unknown as PurchaseDetail]]) {
      await act(async () => root.render(<PurchaseDecisionModal isOpen queue={queue} isLoading={false}
        initialPurchaseId={12} onOpenChange={close} onDecided={vi.fn()} />));
      expect(container.textContent).not.toContain('stale');
      const retry = container.querySelector<HTMLButtonElement>('[role=alert] button')!;
      await act(async () => retry.click());
      expect(dispatch).toHaveBeenCalledWith({ foreground: true });
      expect(close).not.toHaveBeenCalled();
    }
  } finally {
    indexFailed = false;
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

it('closes the contract picker when a refresh removes its purchase', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const render = (ids: number[]) => act(async () => {
    const queue = ids.map((id) => ({
      id, title: String(id), organization: {}, items: [], files: [], actions: { activeTaskId: id, canApproveTask: true },
      stages: [{ purpose: { value: 'SIGN_OFF' }, tasks: [{ id, requiresFileType: 'CONTRACT' }] }],
    } as unknown as PurchaseDetail));
    root.render(<PurchaseDecisionModal isOpen queue={queue} isLoading={false}
      onOpenChange={vi.fn()} onDecided={vi.fn()} />);
  });
  try {
    await render([1, 2]);
    await act(async () => container.querySelector<HTMLButtonElement>('[data-open-picker]')!.click());
    expect(container.querySelector('[data-picker]')?.getAttribute('data-picker')).toBe('1');
    await render([2]);
    expect(container.querySelector('h1')?.textContent).toBe('2');
    expect(container.querySelector('[data-picker]')).toBeNull();
    await render([1]);
    expect(container.querySelector('[data-picker]')).toBeNull();
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

it('offers a retry after a failed window without treating the queue as empty', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const close = vi.fn();
  dispatch.mockClear().mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('offline'));
  try {
    await act(async () => root.render(<PurchaseDecisionModal isOpen queue={[{ id: 3, pay: true }]}
      isLoading={false} onOpenChange={close} onDecided={vi.fn()} />));
    const retry = container.querySelector<HTMLButtonElement>('[role=alert] button')!;
    expect(retry.textContent).toBe('Повторить');
    await act(async () => retry.click());
    expect(dispatch.mock.calls.filter(([action]) => action?.ids)).toHaveLength(2);
    expect(container.querySelector('[role=alert]')).toBeNull();
    expect(close).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

it('loads the focused block only, pages across the boundary and cancels a pending window on close', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const queue = Array.from({ length: 12 }, (_, index) => ({ id: index + 1, pay: false }));
  const render = (isOpen: boolean, loading = false) => act(async () => {
    root.render(<PurchaseDecisionModal isOpen={isOpen} queue={queue} isLoading={loading}
      initialPurchaseId={7} onOpenChange={vi.fn()} onDecided={vi.fn()} />);
  });
  const windows = () => dispatch.mock.calls.map(([action]) => action).filter((action) => action?.ids);
  dispatch.mockClear();
  try {
    await render(false);
    await render(true, true);
    expect(windows()).toEqual([]);
    await render(true);
    expect(windows().map(({ ids }) => ids)).toEqual([[6, 7, 8, 9, 10]]);
    cards.push(...[6, 7].map((id) => ({
      id, title: String(id), stages: [], items: [], files: [], actions: {}, organization: {},
    } as unknown as PurchaseDetail)));
    await render(true);
    expect(container.querySelector('h1')?.textContent).toBe('7');
    const previous = container.querySelector('button')!;
    await act(async () => previous.click());
    expect(container.querySelector('h1')?.textContent).toBe('6');
    expect(windows()).toHaveLength(1);
    await act(async () => previous.click());
    expect(windows().map(({ ids }) => ids)).toEqual([[6, 7, 8, 9, 10], [1, 2, 3, 4, 5]]);
    expect(windows()[0].signal.aborted).toBe(true);
    await render(false);
    expect(windows()[1].signal.aborted).toBe(true);
  } finally {
    await act(async () => root.unmount());
    cards.length = 0;
    vi.unstubAllGlobals();
  }
});

it('tracks the selected purchase across queue changes and respects manual navigation', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const render = (ids: number[], loading = false, open = true, focus: number | null = 51) => act(async () => {
    const queue = ids.map(id => ({
      id, title: String(id), stages: [], items: [], files: [], actions: {}, organization: {},
    } as unknown as PurchaseDetail));
    root.render(<PurchaseDecisionModal isOpen={open} queue={queue} isLoading={loading}
      initialPurchaseId={focus} onOpenChange={vi.fn()} onDecided={vi.fn()} />);
  });
  try {
    await render([51], true);
    await render([1, 2, 3, 4, 5, 51, 7]);
    expect(container.querySelector('h1')?.textContent).toBe('51');
    expect(container.querySelector('span')?.textContent).toBe('6 из 7');
    const previous = container.querySelector('button')!;
    expect(previous.disabled).toBe(false);
    await act(async () => previous.click());
    expect(container.querySelector('h1')?.textContent).toBe('5');
    await render([51, 5, 4, 3, 2, 1]);
    expect(container.querySelector('h1')?.textContent).toBe('5');
    expect(container.querySelector('span')?.textContent).toBe('2 из 6');
    await render([51, 4, 3, 2, 1]);
    expect(container.querySelector('h1')?.textContent).toBe('4');
    await render([], false, false);
    await render([1, 2], true, true, null);
    await render([2, 1], false, true, null);
    expect(container.querySelector('h1')?.textContent).toBe('2');
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
