let memoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (memoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || 'Unexpected server response.' };
  }
  if (!res.ok) {
    const errMsg =
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error: string }).error)
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

/**
 * Downloads/opens a protected KYC document using the in-memory Bearer token.
 * Uses a Blob URL instead of exposing tokens in query strings.
 */
export async function fetchProtectedDocumentUrl(
  clientId: string,
  docType: string
): Promise<{ url: string; mimeType: string }> {
  const headers = new Headers();
  if (memoryToken) headers.set('Authorization', `Bearer ${memoryToken}`);
  const res = await fetch(`/api/documents/${encodeURIComponent(clientId)}/${encodeURIComponent(docType)}`, {
    headers,
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({ error: 'Document unavailable.' }));
    throw new Error(errData.error || 'Could not load document.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  return { url, mimeType: blob.type };
}
