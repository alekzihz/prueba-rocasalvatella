import { DOCUMENTS_ALL_ENDPOINT, getApiUrl } from '../config'

export type DocumentType = 'contrato' | 'politica'

export interface DocumentRecord {
  id: number
  name: string
  type: DocumentType
}

export type DocumentsApiErrorKind = 'network' | 'http' | 'invalid-response'

export class DocumentsApiError extends Error {
  readonly kind: DocumentsApiErrorKind
  readonly status?: number

  constructor(message: string, kind: DocumentsApiErrorKind, status?: number) {
    super(message)
    this.name = 'DocumentsApiError'
    this.kind = kind
    this.status = status
  }
}

export async function listAllDocuments(accessToken: string): Promise<DocumentRecord[]> {
  let response: Response

  try {
    response = await fetch(getApiUrl(DOCUMENTS_ALL_ENDPOINT), {
      headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` },
    })
  } catch {
    throw new DocumentsApiError('No se pudo conectar con el backend.', 'network')
  }

  if (!response.ok) {
    throw new DocumentsApiError(getDocumentsErrorMessage(response.status), 'http', response.status)
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new DocumentsApiError('El backend devolvió un catálogo no válido.', 'invalid-response', response.status)
  }

  if (!Array.isArray(payload)) {
    throw new DocumentsApiError('El backend devolvió un catálogo no válido.', 'invalid-response', response.status)
  }

  return payload.map(normalizeDocument)
}

export function getDocumentsErrorMessage(status: number): string {
  if (status === 401) return 'La sesión ha caducado. Inicia sesión de nuevo.'
  if (status === 403) return 'No tienes permisos para consultar el catálogo documental.'
  if (status === 404) return 'El endpoint de catálogo documental todavía no está disponible.'
  if (status === 503) return 'El almacenamiento documental no está disponible.'
  return 'No se pudo cargar el catálogo documental.'
}

function normalizeDocument(value: unknown): DocumentRecord {
  if (!isRecord(value) || typeof value.id !== 'number' || typeof value.nombre !== 'string' || !isDocumentType(value.tipo)) {
    throw new DocumentsApiError('El backend devolvió un documento no válido.', 'invalid-response')
  }

  return { id: value.id, name: value.nombre, type: value.tipo }
}

function isDocumentType(value: unknown): value is DocumentType {
  return value === 'contrato' || value === 'politica'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
