import { formatVoicemailUserName } from '@/features/Voicemail/utils';
import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';

/**
 * Заголовок с ФИО текущего пользователя.
 *
 * Нужен голосовой почте: её микросервис подписывает журнал прослушиваний, а имя
 * взять неоткуда — в JWT только логин. Ставится здесь, а не у вызывающих,
 * потому что путей к записи несколько (плеер в панели, превью из списка,
 * кнопка «Скачать»), и заголовок на любом пропущенном превращается в «v.petrov».
 *
 * Остальные эндпоинты портала его просто игнорируют.
 *
 * `encodeURIComponent` обязателен: в HTTP-заголовок кириллицу не положить,
 * `fetch` бросает TypeError. На бэке раскодируется `url.PathUnescape`.
 */
function displayNameHeader(): Record<string, string> {
  const name = formatVoicemailUserName(store.getState().auth.user);
  return name ? { 'X-User-Display-Name': encodeURIComponent(name) } : {};
}

/**
 * Качает JWT-защищённый ресурс (`/spa/api/...`) как blob с Bearer-токеном из стора.
 * Нужен там, где `<img src>` / `window.open` не подходят: у них нет заголовка Authorization.
 */
export async function fetchAuthedBlob(url: string, signal?: AbortSignal): Promise<Blob> {
  const accessToken = store.getState().auth.accessToken;

  return apiFetch<Blob>(url, {
    signal,
    credentials: 'include',
    headers: {
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...displayNameHeader(),
    },
    responseType: 'blob',
  });
}

/** Инициирует скачивание blob в браузере через временный object URL. */
export function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Качает JWT-защищённый файл и сохраняет его в браузере под именем `filename`. */
export async function downloadAuthedFile(url: string, filename: string): Promise<void> {
  const blob = await fetchAuthedBlob(url);
  triggerBrowserDownload(blob, filename);
}
