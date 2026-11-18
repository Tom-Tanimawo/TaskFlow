import { apiRequest } from './apiClient'

export interface AuthSession {
  user?: {
    id?: string
    name?: string
    email?: string
  }
  expires?: string
}

export interface RegisterPayload {
  name: string
  email: string
  password: string
  confirmPassword: string
}

export interface CsrfResponse {
  csrfToken: string
}

export function getSession(signal?: AbortSignal) {
  return apiRequest<AuthSession | null>('/auth/session', { signal })
}

export function register(payload: RegisterPayload, signal?: AbortSignal) {
  return apiRequest<unknown>('/register', {
    method: 'POST',
    body: payload,
    signal,
  })
}

export async function login(
  email: string,
  password: string,
  signal?: AbortSignal,
) {
  const { csrfToken } = await apiRequest<CsrfResponse>('/auth/csrf', { signal })
  const body = new URLSearchParams({
    csrfToken,
    callbackUrl: '/',
    email,
    password,
  }).toString()

  return apiRequest<unknown>('/auth/callback/credentials', {
    method: 'POST',
    body,
    formEncoded: true,
    signal,
    headers: {
      'X-Auth-Return-Redirect': '1',
    },
  })
}

export async function logout(signal?: AbortSignal) {
  const { csrfToken } = await apiRequest<CsrfResponse>('/auth/csrf', { signal })
  const body = new URLSearchParams({
    csrfToken,
    callbackUrl: '/',
  }).toString()

  return apiRequest<unknown>('/auth/signout', {
    method: 'POST',
    body,
    formEncoded: true,
    signal,
    headers: {
      'X-Auth-Return-Redirect': '1',
    },
  })
}
