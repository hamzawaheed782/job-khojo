export class ApiError extends Error {
  constructor(message, { code, details, status } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.details = details;
    this.status = status;
  }
}

export async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const bodyIsForm = options.body instanceof FormData;
  if (options.body && !bodyIsForm && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(payload?.error?.message || 'Something went wrong. Please try again.', {
      code: payload?.error?.code,
      details: payload?.error?.details,
      status: response.status,
    });
  }
  return payload?.data;
}

export function errorForField(error, field) {
  return error?.details?.find(detail => detail.path === field)?.message;
}
