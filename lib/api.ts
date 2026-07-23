/**
 * Client-side (and server-compatible) API helpers.
 *
 * Design goals:
 * - Keep behavior predictable: return parsed JSON when possible.
 * - Do not enforce a single response shape: different endpoints return different schemas.
 * - Avoid throwing on non-2xx by default (callers already use try/catch inconsistently).
 */

export type ApiFetchInit = RequestInit & {
	/** Optional query params merged into the URL */
	query?: Record<string, string | number | boolean | null | undefined>
}

function buildUrl(
	input: string,
	query?: ApiFetchInit['query']
): string {
	if (!query || Object.keys(query).length === 0) return input

	const hasProtocol = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(input)
	const base = hasProtocol
		? undefined
		: typeof window !== 'undefined'
			? window.location.origin
			: 'http://localhost'

	const url = new URL(input, base)

	for (const [key, value] of Object.entries(query)) {
		if (value === undefined || value === null) continue
		url.searchParams.set(key, String(value))
	}

	return hasProtocol ? url.toString() : url.pathname + url.search
}

async function readJsonSafe(res: Response): Promise<any> {
	const contentType = res.headers.get('content-type') || ''
	if (!contentType.toLowerCase().includes('application/json')) {
		// Some routes may still return JSON without a proper content-type.
		// Try JSON first; if that fails, fall back to text.
		try {
			return await res.json()
		} catch {
			try {
				return await res.text()
			} catch {
				return null
			}
		}
	}

	try {
		return await res.json()
	} catch {
		return null
	}
}

function mergeHeaders(
	base: HeadersInit | undefined,
	extra: HeadersInit | undefined
): Headers {
	const headers = new Headers(base || undefined)
	if (extra) {
		const extraHeaders = new Headers(extra)
		extraHeaders.forEach((value, key) => headers.set(key, value))
	}
	return headers
}

export async function apiFetch<T = any>(
	input: string,
	init?: ApiFetchInit
): Promise<T> {
	const url = buildUrl(input, init?.query)

	const headers = mergeHeaders(
		{
			Accept: 'application/json'
		},
		init?.headers
	)

	const res = await fetch(url, {
		...init,
		headers
	})

	const body = await readJsonSafe(res)

	// If the server returned a structured JSON body, prefer it.
	if (body !== null && body !== undefined && body !== '') {
		return body as T
	}

	// Fallback object for empty responses, preserving HTTP status.
	if (!res.ok) {
		return {
			ok: false,
			status: res.status,
			error: res.statusText || 'request_failed'
		} as any as T
	}

	return {} as T
}

export async function apiPostJson<T = any>(
	input: string,
	data?: any,
	init?: Omit<ApiFetchInit, 'method' | 'body'>
): Promise<T> {
	const headers = mergeHeaders(init?.headers, {
		'Content-Type': 'application/json'
	})

	return apiFetch<T>(input, {
		...init,
		method: 'POST',
		headers,
		body: data === undefined ? undefined : JSON.stringify(data)
	})
}

export async function apiPatchJson<T = any>(
	input: string,
	data?: any,
	init?: Omit<ApiFetchInit, 'method' | 'body'>
): Promise<T> {
	const headers = mergeHeaders(init?.headers, {
		'Content-Type': 'application/json'
	})

	return apiFetch<T>(input, {
		...init,
		method: 'PATCH',
		headers,
		body: data === undefined ? undefined : JSON.stringify(data)
	})
}

export async function apiPutJson<T = any>(
	input: string,
	data?: any,
	init?: Omit<ApiFetchInit, 'method' | 'body'>
): Promise<T> {
	const headers = mergeHeaders(init?.headers, {
		'Content-Type': 'application/json'
	})

	return apiFetch<T>(input, {
		...init,
		method: 'PUT',
		headers,
		body: data === undefined ? undefined : JSON.stringify(data)
	})
}

export async function apiDelete<T = any>(
	input: string,
	init?: Omit<ApiFetchInit, 'method'>
): Promise<T> {
	return apiFetch<T>(input, {
		...init,
		method: 'DELETE'
	})
}

