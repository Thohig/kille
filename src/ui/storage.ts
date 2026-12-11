// localStorage kan vara avstängt (privat läge m.m.): allt går via try/catch.

export function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function save(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignoreras */
  }
}

export function remove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignoreras */
  }
}

export function loadSession(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function saveSession(key: string, value: string): void {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    /* ignoreras */
  }
}

const NAME_KEY = 'kille.namn';
export const loadName = () => load(NAME_KEY) ?? '';
export const saveName = (name: string) => save(NAME_KEY, name.trim());
