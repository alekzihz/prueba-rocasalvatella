const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim() ?? ''

export const API_BASE_URL = configuredApiBaseUrl.replace(/\/$/, '')
export const CONTRACT_UPLOAD_ENDPOINT =
  import.meta.env.VITE_CONTRACT_UPLOAD_ENDPOINT?.trim() || '/api/v1/contratos/upload'

const configuredMaxUploadSizeMb = Number(import.meta.env.VITE_MAX_UPLOAD_SIZE_MB)

export const MAX_UPLOAD_SIZE_BYTES =
  Number.isFinite(configuredMaxUploadSizeMb) && configuredMaxUploadSizeMb > 0
    ? configuredMaxUploadSizeMb * 1024 * 1024
    : undefined

export function getContractUploadUrl(): string {
  if (!API_BASE_URL) {
    return CONTRACT_UPLOAD_ENDPOINT
  }

  const endpoint = CONTRACT_UPLOAD_ENDPOINT.startsWith('/')
    ? CONTRACT_UPLOAD_ENDPOINT
    : `/${CONTRACT_UPLOAD_ENDPOINT}`

  return `${API_BASE_URL}${endpoint}`
}
