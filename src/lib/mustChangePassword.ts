const PENDING_KEY = 'pendingMustChangePassword';
const FLAGS_KEY = 'mustChangePasswordUserIds';

const SIMPLE_PASSWORDS = new Set([
  '1234',
  '12345',
  '123456',
  '1234567',
  '12345678',
  '123456789',
  'password',
  'qwerty',
  'qwerty123',
  'admin',
  '111111',
  '000000',
]);

export const MIN_STRONG_PASSWORD_LENGTH = 8;
export const PASSWORD_CHANGE_PATH = '/account';

export function isSimplePassword(login: string, password: string): boolean {
  const trimmed = password.trim();
  if (trimmed.length < MIN_STRONG_PASSWORD_LENGTH) {
    return true;
  }

  const loginNorm = login.trim().toLowerCase();
  if (loginNorm !== '' && trimmed.toLowerCase() === loginNorm) {
    return true;
  }

  return SIMPLE_PASSWORDS.has(trimmed.toLowerCase());
}

export function setPendingMustChangePassword(value: boolean): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    sessionStorage.setItem(PENDING_KEY, value ? '1' : '0');
  } catch {
    // private mode / quota
  }
}

export function clearPendingMustChangePassword(): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // ignore
  }
}

export function applyMustChangePasswordForUser(userId: number): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    const pending = sessionStorage.getItem(PENDING_KEY);
    if (pending !== null) {
      sessionStorage.removeItem(PENDING_KEY);
      persistMustChangePassword(userId, pending === '1');
    }
  } catch {
    // ignore
  }

  return readMustChangePassword(userId);
}

export function persistMustChangePassword(userId: number, value: boolean): void {
  const ids = new Set(readFlagIds());
  if (value) {
    ids.add(userId);
  } else {
    ids.delete(userId);
  }
  writeFlagIds([...ids]);
}

export function readMustChangePassword(userId: number): boolean {
  return readFlagIds().includes(userId);
}

function readFlagIds(): number[] {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const raw = localStorage.getItem(FLAGS_KEY);
    if (!raw) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((id): id is number => typeof id === 'number');
  } catch {
    return [];
  }
}

function writeFlagIds(ids: number[]): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    localStorage.setItem(FLAGS_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}
