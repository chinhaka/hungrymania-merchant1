const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://admin.hungrymania.com/api';

export const AUTH_TOKEN_KEY = 'hungrymenia_auth_token';
export const AUTH_USER_KEY = 'hungrymenia_user';

export interface AuthUser {
  id: number | string;
  name: string;
  email: string;
  role_id: number;
  restaurant_id?: number | null;
  branch_id?: number | null;
  restaurant_name?: string | null;
  branch_name?: string | null;
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(AUTH_USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function setAuthSession(token: string, user?: AuthUser | null): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  if (user) {
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  }
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  const token = getAuthToken();
  if (!token) return null;

  try {
    const res = await fetch(`${API_URL}/user`, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      if (res.status === 401) {
        clearAuthSession();
      }
      return getStoredUser();
    }

    const data = await res.json();
    const resolvedUser: AuthUser | null = data.user ?? data.data ?? data ?? null;
    if (resolvedUser && resolvedUser.role_id) {
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(resolvedUser));
      return resolvedUser;
    }
    return getStoredUser();
  } catch {
    return getStoredUser();
  }
}

export async function logoutAndRedirect(replaceRoute: (path: string) => void): Promise<void> {
  const token = getAuthToken();
  try {
    if (token) {
      await fetch(`${API_URL}/logout`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
    }
  } catch {
    // Proceed with local session cleanup even if network/token call fails
  } finally {
    clearAuthSession();
    replaceRoute('/');
  }
}