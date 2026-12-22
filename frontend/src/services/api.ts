import type {
  ApiErrorResponse,
  DeleteFileResponse,
  EliteZFile,
  FileCategory,
  FilesListResponse,
  SessionResponse,
  SortOption,
  StorageResponse,
  UploadSessionRequest,
  UploadSessionResponse,
} from '@/types';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'eliteZ');
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    let code = 'REQUEST_FAILED';
    let message = `Request failed (${response.status})`;
    try {
      const json = (await response.json()) as Partial<ApiErrorResponse>;
      if (json.error?.code) code = json.error.code;
      if (json.error?.message) message = json.error.message;
    } catch {
      // Ignore non-JSON error body
    }
    throw new ApiClientError(response.status, code, message);
  }

  return (await response.json()) as T;
}

export const api = {
  getSession(refresh = false): Promise<SessionResponse> {
    return apiFetch<SessionResponse>(refresh ? '/api/auth/session?refresh=1' : '/api/auth/session');
  },

  logout(): Promise<{ loggedOut: boolean }> {
    return apiFetch<{ loggedOut: boolean }>('/api/auth/logout', { method: 'POST' });
  },

  listFiles(params: {
    category?: FileCategory;
    search?: string;
    sort?: SortOption;
    pageSize?: number;
    pageToken?: string | null;
  }): Promise<FilesListResponse> {
    const query = new URLSearchParams();
    if (params.category) query.set('category', params.category);
    if (params.search?.trim()) query.set('search', params.search.trim());
    if (params.sort) query.set('sort', params.sort);
    if (params.pageSize) query.set('pageSize', String(params.pageSize));
    if (params.pageToken) query.set('pageToken', params.pageToken);
    const qs = query.toString();
    return apiFetch<FilesListResponse>(qs ? `/api/files?${qs}` : '/api/files');
  },

  getFile(id: string): Promise<EliteZFile> {
    return apiFetch<EliteZFile>(`/api/files/${encodeURIComponent(id)}`);
  },

  deleteFile(id: string): Promise<DeleteFileResponse> {
    return apiFetch<DeleteFileResponse>(`/api/files/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  getStorage(): Promise<StorageResponse> {
    return apiFetch<StorageResponse>('/api/storage');
  },

  createUploadSession(payload: UploadSessionRequest): Promise<UploadSessionResponse> {
    return apiFetch<UploadSessionResponse>('/api/upload/session', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getDownloadUrl(id: string, inline = false): string {
    const base = `/api/files/${encodeURIComponent(id)}/download`;
    return inline ? `${base}?inline=1` : base;
  },
};

export function triggerFileDownload(file: EliteZFile): void {
  const link = document.createElement('a');
  link.href = api.getDownloadUrl(file.id, false);
  link.download = file.name;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}
