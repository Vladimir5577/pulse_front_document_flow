import { useCallback, useEffect, useState } from 'react';

import { useLocalStorage } from '@/hooks/useLocalStorage';
import { apiFetch } from '@/lib/api';
import { useAppSelector } from '@/redux/hooks';
import { store } from '@/redux/store';

export type ChatModel = { id: string; label: string };

type ModelCatalog = { models: ChatModel[]; defaultModel: string };

export function useChatModels() {
  const userId = useAppSelector(state => state.auth.user?.id);
  const [readPreference, savePreference] = useLocalStorage<string>(`ai-chat-model:${userId}`);
  const [catalog, setCatalog] = useState<ModelCatalog | null>(null);
  const [failed, setFailed] = useState(false);
  const [preferredId, setPreferredId] = useState('');
  const [attempt, setAttempt] = useState(0);
  const reloadModels = useCallback(() => setAttempt(current => current + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    setCatalog(null);
    setPreferredId(readPreference() ?? '');
    if (userId != null) {
      apiFetch<ModelCatalog>('/spa/api/ai/models', {
        headers: { Authorization: `Bearer ${store.getState().auth.accessToken}` },
        signal: controller.signal,
        isCustomErrorHandler: true,
        cache: 'no-store',
      }).then(result => {
        if (!controller.signal.aborted) setCatalog(result);
      }).catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    }
    return () => controller.abort();
  }, [attempt, readPreference, userId]);

  const models = catalog?.models ?? [];
  const selectedModel = models.find(model => model.id === preferredId)
    ?? models.find(model => model.id === catalog?.defaultModel)
    ?? models[0];

  function selectModel(id: string) {
    if (!models.some(model => model.id === id)) return;
    setPreferredId(id);
    savePreference(id);
  }

  return { models, selectedModel, loading: catalog === null && !failed, failed, selectModel, reloadModels };
}
