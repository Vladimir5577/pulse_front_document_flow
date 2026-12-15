import { toast } from '@/components/Toast';

export async function copyTextToClipboard(
  text: string,
  successMessage = 'Скопировано в буфер обмена',
): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else if (typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (!copied) throw new Error('execCommand copy failed');
    } else {
      throw new Error('Clipboard unavailable');
    }
    toast.success(successMessage);
    return true;
  } catch {
    toast.error('Не удалось скопировать в буфер обмена');
    return false;
  }
}
