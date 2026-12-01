import { DOCUMENTS_ALL_ENDPOINT, getApiUrl, getDocumentUrl } from '../config'

export type DocumentType = 'contrato' | 'politica'
export type DocumentStatus = 'preparado' | 'indexado' | 'extraido' | 'pendiente'

export interface DocumentRecord {
  id: number
  name: string
  type: DocumentType
  status: DocumentStatus
}

export interface DocumentIndexResult {
  id: number
  status: string
}

export interface DocumentEvidence {
  documentId: number
  page: number
  fragment: string
  sha256: string
}

export interface DocumentExtraction {
  provider: string | null
  cif: string | null
  subject: string | null
  annualAmountWithoutVat: string | null
  startDate: string | null
  endDate: string | null
  automaticRenewal: boolean | null
  penalties: string | null
  reviewStatus: string
  references: Record<string, DocumentEvidence>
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
    throw new DocumentsApiError('No se pudo conectar con el servicio.', 'network')
  }

  if (!response.ok) {
    throw new DocumentsApiError(getDocumentsErrorMessage(response.status), 'http', response.status)
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new DocumentsApiError('El servicio devolvió un catálogo no válido.', 'invalid-response', response.status)
  }

  if (!Array.isArray(payload)) {
    throw new DocumentsApiError('El servicio devolvió un catálogo no válido.', 'invalid-response', response.status)
  }

  return payload.map(normalizeDocument)
}

export async function getDocument(accessToken: string, documentId: number): Promise<DocumentRecord> {
  let response: Response

  try {
    response = await fetch(getDocumentUrl(documentId), {
      headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` },
    })
  } catch {
    throw new DocumentsApiError('No se pudo conectar con el servicio.', 'network')
  }

  if (!response.ok) {
    throw new DocumentsApiError(getDocumentErrorMessage(response.status), 'http', response.status)
  }

  try {
    return normalizeDocument(await response.json())
  } catch (error) {
    if (error instanceof DocumentsApiError) throw error
    throw new DocumentsApiError('El servicio devolvió un documento no válido.', 'invalid-response', response.status)
  }
}

export async function downloadDocument(accessToken: string, documentId: number): Promise<Blob> {
  let response: Response

  try {
    response = await fetch(`${getDocumentUrl(documentId)}/archivo`, {
      headers: { Accept: 'application/pdf', Authorization: `Bearer ${accessToken}` },
    })
  } catch {
    throw new DocumentsApiError('No se pudo conectar con el servicio.', 'network')
  }

  if (!response.ok) {
    throw new DocumentsApiError(getDocumentErrorMessage(response.status), 'http', response.status)
  }

  return response.blob()
}

export async function indexDocument(accessToken: string, documentId: number): Promise<DocumentIndexResult> {
  let response: Response

  try {
    response = await fetch(`${getDocumentUrl(documentId)}/indexar`, {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` },
    })
  } catch {
    throw new DocumentsApiError('No se pudo conectar con el servicio.', 'network')
  }

  if (!response.ok) {
    throw new DocumentsApiError(getDocumentErrorMessage(response.status), 'http', response.status)
  }

  try {
    const payload: unknown = await response.json()
    if (!isRecord(payload) || typeof payload.id !== 'number' || typeof payload.estado !== 'string') {
      throw new DocumentsApiError('El servicio devolvió un estado de indexación no válido.', 'invalid-response', response.status)
    }
    return { id: payload.id, status: payload.estado }
  } catch (error) {
    if (error instanceof DocumentsApiError) throw error
    throw new DocumentsApiError('El servicio devolvió un estado de indexación no válido.', 'invalid-response', response.status)
  }
}

export async function extractDocument(accessToken: string, documentId: number): Promise<DocumentExtraction> {
  let response: Response

  try {
    response = await fetch(`${getDocumentUrl(documentId)}/extraer`, {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` },
    })
  } catch {
    throw new DocumentsApiError('No se pudo conectar con el servicio.', 'network')
  }

  if (!response.ok) {
    throw new DocumentsApiError(getDocumentErrorMessage(response.status), 'http', response.status)
  }

  try {
    return normalizeDocumentExtraction(await response.json())
  } catch (error) {
    if (error instanceof DocumentsApiError) throw error
    throw new DocumentsApiError('El servicio devolvió una extracción no válida.', 'invalid-response', response.status)
  }
}

export async function getDocumentExtraction(accessToken: string, documentId: number): Promise<DocumentExtraction> {
  let response: Response

  try {
    response = await fetch(`${getDocumentUrl(documentId)}/extraccion`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` },
    })
  } catch {
    throw new DocumentsApiError('No se pudo conectar con el servicio.', 'network')
  }

  if (!response.ok) {
    throw new DocumentsApiError(getDocumentErrorMessage(response.status), 'http', response.status)
  }

  try {
    return normalizeDocumentExtraction(await response.json())
  } catch (error) {
    if (error instanceof DocumentsApiError) throw error
    throw new DocumentsApiError('El servicio devolvió una extracción no válida.', 'invalid-response', response.status)
  }
}

export async function deleteDocument(accessToken: string, documentId: number): Promise<void> {
  let response: Response

  try {
    response = await fetch(getDocumentUrl(documentId), {
      method: 'DELETE',
      headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` },
    })
  } catch {
    throw new DocumentsApiError('No se pudo conectar con el servicio.', 'network')
  }

  if (!response.ok) {
    throw new DocumentsApiError(getDocumentErrorMessage(response.status), 'http', response.status)
  }
}

export function getDocumentsErrorMessage(status: number): string {
  if (status === 401) return 'La sesión ha caducado. Inicia sesión de nuevo.'
  if (status === 403) return 'No tienes permisos para consultar el catálogo documental.'
  if (status === 404) return 'El endpoint de catálogo documental todavía no está disponible.'
  if (status === 503) return 'El almacenamiento documental no está disponible.'
  return 'No se pudo cargar el catálogo documental.'
}

export function getDocumentErrorMessage(status: number): string {
  if (status === 401) return 'La sesión ha caducado. Inicia sesión de nuevo.'
  if (status === 403) return 'No tienes permisos para gestionar este documento.'
  if (status === 404) return 'El documento no existe o ya fue eliminado.'
  if (status === 422) return 'El servicio no pudo procesar el documento.'
  if (status === 503) return 'El almacenamiento documental no está disponible.'
  return 'No se pudo completar la operación documental.'
}

function normalizeDocument(value: unknown): DocumentRecord {
  if (!isRecord(value) || typeof value.id !== 'number' || typeof value.nombre !== 'string'
    || !isDocumentType(value.tipo)) {
    throw new DocumentsApiError('El servicio devolvió un documento no válido.', 'invalid-response')
  }

  return { id: value.id, name: value.nombre, type: value.tipo, status: normalizeDocumentStatus(value.estado) }
}

function normalizeDocumentExtraction(value: unknown): DocumentExtraction {
  if (!isRecord(value)
    || !isNullableString(value.proveedor)
    || !isNullableString(value.cif)
    || !isNullableString(value.objeto)
    || !isNullableAmount(value.importe_anual_sin_iva)
    || !isNullableString(value.fecha_inicio)
    || !isNullableString(value.fecha_fin)
    || !isNullableBoolean(value.renovacion_automatica)
    || !isNullableString(value.penalizaciones)
    || typeof value.estado_revision !== 'string'
    || !isRecord(value.referencias)) {
    throw new DocumentsApiError('El servicio devolvió una extracción no válida.', 'invalid-response')
  }

  const references: Record<string, DocumentEvidence> = {}
  for (const [field, evidence] of Object.entries(value.referencias)) {
    if (!isRecord(evidence)
      || typeof evidence.documento_id !== 'number'
      || typeof evidence.pagina !== 'number'
      || typeof evidence.fragmento !== 'string'
      || typeof evidence.sha256 !== 'string') {
      throw new DocumentsApiError('El servicio devolvió una extracción no válida.', 'invalid-response')
    }
    references[field] = {
      documentId: evidence.documento_id,
      page: evidence.pagina,
      fragment: evidence.fragmento,
      sha256: evidence.sha256,
    }
  }

  return {
    provider: value.proveedor,
    cif: value.cif,
    subject: value.objeto,
    annualAmountWithoutVat: value.importe_anual_sin_iva === null ? null : String(value.importe_anual_sin_iva),
    startDate: value.fecha_inicio,
    endDate: value.fecha_fin,
    automaticRenewal: value.renovacion_automatica,
    penalties: value.penalizaciones,
    reviewStatus: value.estado_revision,
    references,
  }
}

function isDocumentType(value: unknown): value is DocumentType {
  return value === 'contrato' || value === 'politica'
}

function normalizeDocumentStatus(value: unknown): DocumentStatus {
  return value === 'indexado' ? 'indexado' : 'pendiente'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

function isNullableAmount(value: unknown): value is string | number | null {
  return value === null || typeof value === 'string' || typeof value === 'number'
}

function isNullableBoolean(value: unknown): value is boolean | null {
  return value === null || typeof value === 'boolean'
}
