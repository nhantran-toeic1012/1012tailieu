import firebaseConfig from '../../firebase-applet-config.json';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file openid email profile';
const TOKEN_STORAGE_KEY = 'toeic1012_google_token_v1';
const PROFILE_STORAGE_KEY = 'toeic1012_google_profile_v1';

export interface GoogleAccountProfile {
  email: string;
  name: string;
  picture?: string;
}

interface StoredGoogleToken {
  accessToken: string;
  expiresAt: number;
}

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: GoogleTokenResponse) => void;
            error_callback?: (error: { type: string; message?: string }) => void;
          }) => GoogleTokenClient;
          revoke?: (token: string, done: () => void) => void;
        };
      };
    };
  }
}

let gisLoadPromise: Promise<void> | null = null;

export function getGoogleOAuthClientId(): string {
  const envClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
  return envClientId || firebaseConfig.oAuthClientId || '';
}

export function initGoogleAuth(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Không thể tải Google Identity Services.')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Không thể tải Google Identity Services.'));
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

export function getGoogleAccessToken(): string | null {
  try {
    const raw = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredGoogleToken;
    if (!parsed.accessToken || Date.now() >= parsed.expiresAt) {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      return null;
    }
    return parsed.accessToken;
  } catch {
    return null;
  }
}

export function getStoredGoogleProfile(): GoogleAccountProfile | null {
  try {
    const raw = sessionStorage.getItem(PROFILE_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as GoogleAccountProfile) : null;
  } catch {
    return null;
  }
}

export function clearGoogleAccessToken(): void {
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(PROFILE_STORAGE_KEY);
}

async function fetchGoogleUserProfile(accessToken: string): Promise<GoogleAccountProfile> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    return { email: 'Google Account', name: 'Google Drive User' };
  }
  const data = (await res.json()) as { email?: string; name?: string; picture?: string };
  return {
    email: data.email || 'Google Account',
    name: data.name || data.email || 'Google Drive User',
    picture: data.picture,
  };
}

export async function googleSignIn(): Promise<{
  accessToken: string;
  profile: GoogleAccountProfile;
}> {
  const clientId = getGoogleOAuthClientId();
  if (!clientId) {
    throw new Error('Thiếu Google OAuth Client ID.');
  }

  await initGoogleAuth();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Trình duyệt chưa sẵn sàng Google OAuth.');
  }

  const token = await new Promise<string>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(new Error(response.error || 'Đăng nhập Google không thành công.'));
          return;
        }
        const expiresIn = (response.expires_in ?? 3500) * 1000;
        const stored: StoredGoogleToken = {
          accessToken: response.access_token,
          expiresAt: Date.now() + expiresIn - 60_000,
        };
        sessionStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(stored));
        resolve(response.access_token);
      },
      error_callback: (err) => {
        reject(new Error(err.message || 'Người dùng đã hủy đăng nhập Google.'));
      },
    });
    client.requestAccessToken({ prompt: 'consent' });
  });

  const profile = await fetchGoogleUserProfile(token);
  sessionStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  return { accessToken: token, profile };
}

export function googleLogout(): void {
  const token = getGoogleAccessToken();
  if (token && window.google?.accounts?.oauth2?.revoke) {
    try {
      window.google.accounts.oauth2.revoke(token, () => {});
    } catch {
      // Ignore revoke error
    }
  }
  clearGoogleAccessToken();
}
