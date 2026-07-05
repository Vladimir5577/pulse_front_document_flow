import { beforeEach, describe, expect, it, vi } from 'vitest';

import { documentsFlowUrl } from '@/features/DocumentsFlow/documentsFlowApi';
import { fetchDocumentRecipientHistory } from '@/redux/documentsFlow/documentsFlowThunkHistory';
import type { AppDispatch, RootState } from '../store';

const { apiFetchMock } = vi.hoisted(() => ({
  apiFetchMock: vi.fn(),
}));

vi.mock('@/lib/api', () => ({
  apiFetch: apiFetchMock,
}));

describe('fetchDocumentRecipientHistory', () => {
  beforeEach(() => {
    apiFetchMock.mockReset();
  });

  it('requests incoming recipient history endpoint', async () => {
    const dispatch = vi.fn();
    const getState = vi.fn(() => ({
      auth: { accessToken: 'token-1' },
    }));

    apiFetchMock.mockResolvedValue({
      document: { id: 85, name: 'docTest 44' },
      historyUser: { id: 1746, fullName: 'User' },
      items: [],
    });

    await fetchDocumentRecipientHistory('incoming', 85, 1746)(dispatch as unknown as AppDispatch, getState as unknown as () => RootState);

    expect(apiFetchMock).toHaveBeenCalledWith(
      documentsFlowUrl('/incoming/85/recipients/1746/history'),
      expect.objectContaining({
        method: 'GET',
        headers: { Authorization: 'Bearer token-1' },
      }),
    );
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'documentsFlow/documentHistoryFetched' }),
    );
  });

  it('dispatches error on failure', async () => {
    const dispatch = vi.fn();
    const getState = vi.fn(() => ({
      auth: { accessToken: 'token-1' },
    }));

    apiFetchMock.mockRejectedValue(new Error('access_denied'));

    await expect(
      fetchDocumentRecipientHistory('outgoing', 1, 2)(dispatch as unknown as AppDispatch, getState as unknown as () => RootState),
    ).rejects.toThrow('access_denied');

    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'documentsFlow/documentHistoryFetchError' }),
    );
  });
});
