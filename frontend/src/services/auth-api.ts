import {
  AUTH_LOGIN_ENDPOINT,
  AUTH_CHANGE_PASSWORD_ENDPOINT,
  AUTH_LOGOUT_ENDPOINT,
  AUTH_ME_ENDPOINT,
  getApiUrl,
} from '../config'
import type { AuthUser, LoginResponse } from '../types/auth'

export type AuthApiErrorKind = 'network' | 'http' | 'invalid-response'

export class AuthApiError extends Error {
  readonly kind: AuthApiErrorKind
  readonly status?: number

  constructor(message: string, kind: AuthApiErrorKind, status?: number) {
    super(message)
    this.name = 'AuthApiError'
    this.kind = kind
    this.status = status
  }
}

export async function login(email: string, password: string): Promise<LoginResponse> {
  const response = await requestJson(AUTH_LOGIN_ENDPOINT, {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })

  if (!isRecord(response) || typeof response.access_token !== 'string') {
    throw new AuthApiError('El servicio devolvió una sesión no válida.', 'invalid-response')
  }

  return {
    accessToken: response.access_token,
    tokenType: typeof response.token_type === 'string' ? response.token_type : 'bearer',
    expiresIn: typeof response.expires_in === 'number' ? response.expires_in : null,
  }
}

export async function getCurrentUser(accessToken: string): Promise<AuthUser> {
  const response = await requestJson(AUTH_ME_ENDPOINT, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })

  if (
    !isRecord(response) ||
    !isNonEmptyString(response.empleado_id) ||
    !isNonEmptyString(response.email) ||
    !isNonEmptyString(response.rol)
  ) {
    throw new AuthApiError('El servicio devolvió una identidad no válida.', 'invalid-response')
  }

  return {
    employeeId: response.empleado_id,
    email: response.email,
    role: response.rol,
    firstAccess: typeof response.primer_acceso === 'boolean' ? response.primer_acceso : false,
  }
}

export async function changePassword(
  accessToken: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  await requestJson(AUTH_CHANGE_PASSWORD_ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ password_actual: currentPassword, password_nueva: newPassword }),
    allowEmptyResponse: true,
  })
}

export async function logout(accessToken: string): Promise<void> {
  await requestJson(AUTH_LOGOUT_ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    allowEmptyResponse: true,
  })
}

export function getAuthErrorMessage(error: unknown): string {
  if (!(error instanceof AuthApiError)) {
    return 'No se pudo iniciar sesión. Inténtalo de nuevo.'
  }

  if (error.kind === 'network') {
    return 'No se pudo conectar con el servicio. Comprueba que la API esté en ejecución.'
  }

  if (error.status === 401) {
    return 'El correo o la contraseña no son correctos.'
  }

  if (error.status === 403) {
    return 'La sesión no está habilitada para operar todavía.'
  }

  if (error.kind === 'invalid-response') {
    return error.message
  }

  return 'El servicio no pudo completar el inicio de sesión.'
}

export function getPasswordChangeErrorMessage(error: unknown): string {
  if (!(error instanceof AuthApiError)) {
    return 'No se pudo cambiar la contraseña. Inténtalo de nuevo.'
  }

  if (error.kind === 'network') {
    return 'No se pudo conectar con el servicio. Comprueba que la API esté en ejecución.'
  }

  if (error.status === 401) {
    return 'La contraseña actual no es correcta o la sesión ha caducado.'
  }

  if (error.status === 422) {
    return 'La nueva contraseña no es válida.'
  }

  return 'El servicio no pudo cambiar la contraseña.'
}

interface RequestOptions {
  method?: 'GET' | 'POST'
  headers?: Record<string, string>
  body?: string
  allowEmptyResponse?: boolean
}

async function requestJson(endpoint: string, options: RequestOptions = {}): Promise<unknown> {
  let response: Response

  try {
    response = await fetch(getApiUrl(endpoint), {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
      body: options.body,
    })
  } catch {
    throw new AuthApiError('No se pudo conectar con el servicio.', 'network')
  }

  if (!response.ok) {
    throw new AuthApiError(getHttpErrorMessage(response.status), 'http', response.status)
  }

  if (options.allowEmptyResponse || response.status === 204) {
    return null
  }

  try {
    return await response.json()
  } catch {
    throw new AuthApiError('El servicio devolvió una respuesta no válida.', 'invalid-response', response.status)
  }
}

function getHttpErrorMessage(status: number): string {
  if (status === 401 || status === 403) {
    return 'El servicio rechazó las credenciales.'
  }

  if (status === 422) {
    return 'Revisa el formato del correo y los datos enviados.'
  }

  return 'El servicio no pudo completar la autenticación.'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}
