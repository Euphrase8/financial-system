export interface Single<T> {
  data: T;
}

export interface Page<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type Query = Record<string, string | number | boolean | undefined>;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
  timeoutMs?: number;
}

const BASE = '/api/v1';
const UNAUTHORIZED = 'app:unauthorized';

/** Runs once per expired session response. Returns an unsubscribe function. */
export function onUnauthorized(handler: () => void): () => void {
  window.addEventListener(UNAUTHORIZED, handler);
  return () => window.removeEventListener(UNAUTHORIZED, handler);
}

function toUrl(path: string, query: Query = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const search = params.toString();
  return `${BASE}${path}${search ? `?${search}` : ''}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function toApiError(status: number, payload: unknown): ApiError {
  const error = isRecord(payload) && isRecord(payload.error) ? payload.error : {};
  const fields: Record<string, string> = {};
  if (isRecord(error.fields)) {
    for (const [key, value] of Object.entries(error.fields)) fields[key] = String(value);
  }
  return new ApiError(
    status,
    typeof error.code === 'string' ? error.code : 'unexpected',
    typeof error.message === 'string' ? error.message : 'The request failed. Try again.',
    fields,
    typeof error.request_id === 'string' ? error.request_id : undefined,
  );
}

/**
 * Session cookies are sent automatically. The custom header makes simple
 * cross-site form posts fail, and the API checks it on writes.
 */
async function send(path: string, options: RequestOptions): Promise<Response> {
  const { method = 'GET', body, query, signal, timeoutMs = 20_000 } = options;
  const timeout = AbortSignal.timeout(timeoutMs);

  let response: Response;
  try {
    response = await fetch(toUrl(path, query), {
      method,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json, */*',
        'X-Requested-With': 'app',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (cause) {
    if (signal?.aborted) throw cause;
    throw new ApiError(0, 'network', 'No connection to the server. Check the network and retry.');
  }

  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event(UNAUTHORIZED));
    throw toApiError(response.status, await response.json().catch(() => null));
  }
  return response;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, options);
  if (response.status === 204) return undefined as T;
  return (await response.json().catch(() => null)) as T;
}

/** A file that the server made, under the name the server gave it. */
export async function apiFile(path: string, options: RequestOptions = {}): Promise<File> {
  const response = await send(path, { timeoutMs: 60_000, ...options });
  const content = await response.blob();
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const plain = /filename="?([^";]+)"?/.exec(disposition)?.[1];
  const encoded = /filename\*=utf-8''([^;]+)/i.exec(disposition)?.[1];
  return new File([content], encoded ? decodeURIComponent(encoded) : (plain ?? 'file'), { type: content.type });
}
