import { toast } from 'sonner';
import { refreshToken } from './auth';

let isRefreshing = false;
let failedQueue: { resolve: (value?: unknown) => void; reject: (reason?: unknown) => void }[] = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

interface ApiFetchOptions extends RequestInit {
  customErrorHandler?: (response: Response) => void;
}

export async function apiFetch(input: RequestInfo | URL, options?: ApiFetchOptions): Promise<unknown> {
  try {
    const { customErrorHandler, ...init } = options || {};

    const response = await fetch(input, init);

    if (!response) {
      throw Promise.reject('Сервер не отвечает');
    }

    if (response.status === 500) {
      toast.error('Ошибка сервера', {
        description: 'Произошла внутренняя ошибка. Пожалуйста, попробуйте позже.',
      });
      return response;
    }

    if (response.status === 401) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(newAccessToken => {
          const newInit = { ...init };
          if (newInit.headers) {
            (newInit.headers as Record<string, string>)['Authorization'] = 'Bearer ' + newAccessToken;
          }
          return apiFetch(input, { ...newInit, customErrorHandler });
        });
      }

      isRefreshing = true;
      try {
        const newAccessToken = await refreshToken();
        if (newAccessToken) {
          processQueue(null, newAccessToken);
          const newInit = { ...init };
          if (newInit.headers) {
            (newInit.headers as Record<string, string>)['Authorization'] = 'Bearer ' + newAccessToken;
          }
          return apiFetch(input, { ...newInit, customErrorHandler });
        } else {
          throw new Error('Unable to refresh token');
        }
      } catch (error) {
        processQueue(error, null);
        return Promise.reject(error);
      } finally {
        isRefreshing = false;
      }
    }

    if (!response.ok) {
      if (customErrorHandler) {
        customErrorHandler(response);
      } else {
        const errorData = await response.json().catch(() => ({ message: 'Не удалось получить детали ошибки.' }));
        toast.error(`Ошибка: ${response.status}`, {
          description: errorData.message || 'Произошла неизвестная ошибка.',
        });
      }
    }

    const data = await response.json();
    return data;

  } catch (error) {
    if (error instanceof TypeError && error.message === 'Failed to fetch') {
      toast.error('Сетевая ошибка', {
        description: 'Не удалось подключиться к серверу. Проверьте ваше интернет-соединение.',
      });
    }
    return false;
  }
}
