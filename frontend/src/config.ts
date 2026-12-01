const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim() ?? ''

export const API_BASE_URL = configuredApiBaseUrl.replace(/\/$/, '')
export const AUTH_LOGIN_ENDPOINT = import.meta.env.VITE_AUTH_LOGIN_ENDPOINT?.trim() || '/api/v1/auth/login'
export const AUTH_ME_ENDPOINT = import.meta.env.VITE_AUTH_ME_ENDPOINT?.trim() || '/api/v1/auth/me'
export const AUTH_CHANGE_PASSWORD_ENDPOINT =
  import.meta.env.VITE_AUTH_CHANGE_PASSWORD_ENDPOINT?.trim() || '/api/v1/auth/cambiar-password'
export const AUTH_LOGOUT_ENDPOINT = import.meta.env.VITE_AUTH_LOGOUT_ENDPOINT?.trim() || '/api/v1/auth/logout'
export const CONTRACT_UPLOAD_ENDPOINT =
  import.meta.env.VITE_CONTRACT_UPLOAD_ENDPOINT?.trim() || '/api/v1/documentos/upload'
export const DOCUMENTS_ALL_ENDPOINT =
  import.meta.env.VITE_DOCUMENTS_ALL_ENDPOINT?.trim() || '/api/v1/documentos/all'
export const DOCUMENTS_ENDPOINT =
  import.meta.env.VITE_DOCUMENTS_ENDPOINT?.trim() || '/api/v1/documentos'
export const ASSISTANT_ASK_ENDPOINT =
  import.meta.env.VITE_ASSISTANT_ASK_ENDPOINT?.trim() || '/api/v1/asistente/preguntar'
export const ASSISTANT_HISTORY_ENDPOINT =
  import.meta.env.VITE_ASSISTANT_HISTORY_ENDPOINT?.trim() || '/api/v1/asistente/historial'
export const LLM_USAGE_ENDPOINT =
  import.meta.env.VITE_LLM_USAGE_ENDPOINT?.trim() || '/api/v1/dashboard/uso-llm'
export const REQUESTS_ENDPOINT =
  import.meta.env.VITE_REQUESTS_ENDPOINT?.trim() || '/api/v1/solicitudes'

const configuredMaxUploadSizeMb = Number(import.meta.env.VITE_MAX_UPLOAD_SIZE_MB)

export const MAX_UPLOAD_SIZE_BYTES =
  Number.isFinite(configuredMaxUploadSizeMb) && configuredMaxUploadSizeMb > 0
    ? configuredMaxUploadSizeMb * 1024 * 1024
    : undefined

export function getContractUploadUrl(): string {
  return getApiUrl(CONTRACT_UPLOAD_ENDPOINT)
}

export function getDocumentUrl(documentId: number): string {
  return getApiUrl(`${DOCUMENTS_ENDPOINT}/${documentId}`)
}

export function getApiUrl(endpoint: string): string {
  if (!API_BASE_URL) {
    return endpoint
  }

  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`

  return `${API_BASE_URL}${normalizedEndpoint}`
}
