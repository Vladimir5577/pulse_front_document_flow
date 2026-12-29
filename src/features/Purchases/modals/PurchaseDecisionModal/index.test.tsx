import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import type { PurchaseDetail } from '@/types/features/purchases';
import { PurchaseDecisionModal } from './index';

vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
vi.mock('@/components/Dialog', () => ({ useConfirm: vi.fn(), usePrompt: vi.fn() }));
vi.mock('@/components/Toast', () => ({ toast: { success: vi.fn() } }));
vi.mock('@/components/WikiText', () => ({ WikiText: () => null }));
vi.mock('@/redux/hooks', () => ({ useAppDispatch: () => dispatch }));
vi.mock('@/redux/purchases/purchaseApproversThunk', () => ({ fetchPurchaseApprovers: vi.fn() }));
vi.mock('@/features/Purchases/PurchaseDetail/FilePreview', () => ({ FilePreview: () => null }));
vi.mock('../ContractConfirmedPickerModal', () => ({ ContractConfirmedPickerModal: () => null }));
vi.mock('./ContractFileStep', () => ({ ContractFileStep: () => null }));
vi.mock('./ContractReviewStep', () => ({ ContractReviewStep: () => null }));
vi.mock('./TriageStep', () => ({ TriageStep: () => null }));
vi.mock('./Items', () => ({ useItemDraft: () => ({ items: [] }), Items: () => null }));
vi.mock('./BindingDocuments', () => ({ usePurchaseBindings: () => ({}), purchaseNothingToBuy: () => false }));
vi.mock('@heroui/react', () => ({
  Modal: {
    Backdrop: ({ children }: { children: ReactNode }) => children,
    Container: 'div', Dialog: 'div', CloseTrigger: () => null, Header: 'div', Heading: 'h1', Body: () => null,
  },
  Button: ({ isDisabled, onPress, 'aria-label': label }: {
    isDisabled: boolean; onPress: () => void; 'aria-label': string;
  }) => <button disabled={isDisabled} onClick={onPress}>{label}</button>,
  Spinner: () => null,
}));

const dispatch = vi.fn().mockResolvedValue([]);

it('tracks the selected purchase across queue changes and respects manual navigation', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const render = (ids: number[], loading = false, open = true, focus: number | null = 51) => act(async () => {
    const queue = ids.map(id => ({
      id, title: String(id), stages: [], files: [], actions: {}, organization: {},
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
