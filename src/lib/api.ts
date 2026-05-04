import { toast } from 'sonner';

interface ApiFetchOptions extends RequestInit {
  customErrorHandler?: (response: Response) => void;
}

export async function apiFetch(input: RequestInfo | URL, options?: ApiFetchOptions): Promise<unknown> {
  try {
    const { customErrorHandler, ...init } = options || {};

    const response = await fetch(input, init);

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
