const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') || ''

export function isBackendConfigured() {
  return Boolean(API_BASE_URL)
}

export async function apiRequest(path, options = {}) {
  if (!API_BASE_URL) return null

  const { headers, body, ...rest } = options
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    ...rest,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    ...(body !== undefined
      ? { body: typeof body === 'string' ? body : JSON.stringify(body) }
      : {}),
  })

  if (response.status === 204) {
    return null
  }

  let data = null
  try {
    data = await response.json()
  } catch {
    data = null
  }

  if (!response.ok) {
    const error = new Error(data?.error || `Request failed (HTTP ${response.status}).`)
    error.status = response.status
    throw error
  }

  return data
}
