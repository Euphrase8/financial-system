import { ApiError } from './api';

export interface UploadContext {
  /** From 0 to 1. */
  onProgress: (part: number) => void;
  signal: AbortSignal;
}

/** Sends one file with measured progress, which `fetch` cannot report. */
export function uploadFile<T>(path: string, file: File, { onProgress, signal }: UploadContext): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const fail = (status: number, message: string) => reject(new ApiError(status, 'upload', message));
    request.open('POST', `/api/v1${path}`);
    request.responseType = 'json';
    request.setRequestHeader('X-Requested-With', 'app');
    request.upload.onprogress = (event) => event.lengthComputable && onProgress(event.loaded / event.total);
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) return resolve(request.response as T);
      const payload = request.response as { error?: { message?: string } } | null;
      fail(request.status, payload?.error?.message ?? 'The file was not accepted.');
    };
    request.onerror = () => fail(0, 'The connection was lost.');
    request.onabort = () => reject(new DOMException('Cancelled', 'AbortError'));
    signal.addEventListener('abort', () => request.abort(), { once: true });
    const body = new FormData();
    body.append('file', file);
    request.send(body);
  });
}

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}
