import type { ApiErrorBody } from '../types/api'

export class ApiError extends Error {
  status: number
  code?: string
  details: { path?: string; message: string }[]

  constructor(
    status: number,
    message: string,
    code?: string,
    details: { path?: string; message: string }[] = [],
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

const baseUrl = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
  formEncoded?: boolean
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { body, formEncoded = false, headers, ...requestOptions } = options

  const requestHeaders = new Headers(headers)
  if (body !== undefined && !formEncoded) {
    requestHeaders.set('Content-Type', 'application/json')
  }
  if (formEncoded) {
    requestHeaders.set('Content-Type', 'application/x-www-form-urlencoded')
  }

  let response: Response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...requestOptions,
      headers: requestHeaders,
      credentials: 'include',
      body:
        body === undefined
          ? undefined
          : formEncoded
            ? String(body)
            : JSON.stringify(body),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    throw new ApiError(
      0,
      'Unable to reach TaskFlow. Check your network connection and try again.',
    )
  }

  if (response.status === 204) {
    return undefined as T
  }

  const text = await response.text()
  let payload: ApiErrorBody | T | null = null

  if (text) {
    try {
      payload = JSON.parse(text) as ApiErrorBody | T
    } catch {
      if (!response.ok) {
        throw new ApiError(response.status, 'The server returned an invalid response.')
      }
    }
  }

  if (!response.ok) {
    const errorPayload =
      payload && typeof payload === 'object'
        ? (payload as ApiErrorBody)
        : undefined
    const details = errorPayload?.error?.details ?? []
    const message =
      response.status === 500
        ? getStatusMessage(response.status)
        : errorPayload?.error?.message ??
          errorPayload?.message ??
          getStatusMessage(response.status)

    throw new ApiError(
      response.status,
      message,
      errorPayload?.error?.code,
      details,
    )
  }

  return (payload ?? undefined) as T
}

function getStatusMessage(status: number): string {
  switch (status) {
    case 400:
      return 'The request contains invalid data.'
    case 401:
      return 'Please sign in to continue.'
    case 403:
      return 'TaskFlow could not verify this request origin.'
    case 404:
      return 'The requested resource was not found.'
    case 409:
      return 'An account with that email already exists.'
    case 429:
      return 'Too many requests. Please wait and try again.'
    case 500:
      return 'TaskFlow encountered a server error.'
    case 422:
      return 'The task information could not be accepted.'
    default:
      return 'The request could not be completed.'
  }
}
