export const DOCUMENTS_FILTER_DEBOUNCE_MS = 400;
export const DOCUMENTS_FILTER_MIN_TEXT_LENGTH = 2;

export function effectiveTextFilter(value: string): string {
  const trimmed = value.trim();
  return trimmed.length >= DOCUMENTS_FILTER_MIN_TEXT_LENGTH ? trimmed : '';
}

export function shouldApplyTextFilter(draft: string): boolean {
  const length = draft.trim().length;
  return length === 0 || length >= DOCUMENTS_FILTER_MIN_TEXT_LENGTH;
}
