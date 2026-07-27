export const GANTT_EXTENSION_STORAGE_KEY = 'extensionGanttEnabled';

export const EXTENSIONS_CHANGED_EVENT = 'extensions-changed';

export function readGanttExtensionEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(GANTT_EXTENSION_STORAGE_KEY);
    if (raw === null) return false;
    return JSON.parse(raw) === true;
  } catch {
    return false;
  }
}

export function writeGanttExtensionEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) {
      window.localStorage.setItem(GANTT_EXTENSION_STORAGE_KEY, JSON.stringify(true));
    } else {
      window.localStorage.removeItem(GANTT_EXTENSION_STORAGE_KEY);
    }
    window.dispatchEvent(new Event(EXTENSIONS_CHANGED_EVENT));
  } catch {
    // ignore quota / private mode
  }
}
