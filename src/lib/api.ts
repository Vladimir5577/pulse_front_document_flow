import { toast } from 'sonner';

interface ApiFetchOptions extends RequestInit {
  isCustomErrorHandler?: boolean;
}

class ApiError extends Error {
  status: number;

  constructor(status: number) {
    super(`Request failed with status ${status}`);
    this.status = status;
  }
}

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || '';

function buildUrl(endpoint: string): string {
  if (!API_BASE_URL) {
    return endpoint;
  }

  if (/^https?:\/\//i.test(endpoint)) {
    return endpoint;
  }

  const base = API_BASE_URL.replace(/\/+$/, '');
  const path = endpoint.replace(/^\/+/, '');
  return `${base}/${path}`;
}

export async function apiFetch<T>(endpoint: string, options?: ApiFetchOptions): Promise<T> {
  const showToast = !options?.isCustomErrorHandler;

  try {
    const init = { ...(options || {}) };
    delete init.isCustomErrorHandler;
    const url = buildUrl(endpoint);

    const response = await fetch(url, init);

    if (!response.ok) {
      throw new ApiError(response.status);
    }

    const data = (await response.json()) as T;
    return data;

  } catch (error) {
    if (showToast) {
      if (error instanceof ApiError) {
        const description =
          error.status === 500
            ? 'Внутренняя ошибка сервера. Попробуйте повторить позже.'
            : `Сервер вернул ошибку (${error.status}).`;
        toast.error('Ошибка запроса', {
          description,
        });
      } else if (error instanceof TypeError && error.message === 'Failed to fetch') {
        toast.error('Сетевая ошибка', {
          description: 'Не удалось подключиться к серверу. Проверьте ваше интернет-соединение.',
        });
      } else {
        toast.error('Ошибка запроса', {
          description: 'Неверные параметры запроса',
        });
      }
    }
    throw error;
  }
}
