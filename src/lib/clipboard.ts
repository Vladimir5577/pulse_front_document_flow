import { toast } from '@/components/Toast';

export async function copyTextToClipboard(
  text: string,
  successMessage = 'Скопировано в буфер обмена',
): Promise<boolean> {
  let copied = false;

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      // Переходим на резервный способ через textarea (например, без HTTPS или при потере фокуса)
    }
  }

  if (!copied && typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    try {
      textarea.select();
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    } finally {
      document.body.removeChild(textarea);
    }
  }

  if (copied) {
    toast.success(successMessage);
    return true;
  }

  toast.error('Не удалось скопировать в буфер обмена');
  return false;
}
