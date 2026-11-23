export interface ApiResponse<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T | null;
  code?: string;
  message: string;
}

export async function apiRequest<T = Record<string, unknown>>(
  url: string,
  options: { method?: string; body?: unknown } = {}
): Promise<ApiResponse<T>> {
  try {
    const res = await fetch(url, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers:
        options.body !== undefined
          ? { 'Content-Type': 'application/json' }
          : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = (await res.json()) as Record<string, unknown>;
    } catch {
      parsed = null;
    }

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data: parsed as T | null,
        code: typeof parsed?.code === 'string' ? parsed.code : undefined,
        message:
          typeof parsed?.message === 'string'
            ? parsed.message
            : `Request failed (${res.status}).`,
      };
    }

    return {
      ok: true,
      status: res.status,
      data: parsed as T,
      code: typeof parsed?.code === 'string' ? parsed.code : undefined,
      message: typeof parsed?.message === 'string' ? parsed.message : 'OK',
    };
  } catch {
    return {
      ok: false,
      status: 0,
      data: null,
      code: 'NETWORK_ERROR',
      message: 'Could not reach the server.',
    };
  }
}
