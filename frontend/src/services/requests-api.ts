import { getApiUrl, REQUESTS_ENDPOINT } from '../config'

export type PurchaseRequestState = 'registrada' | 'pendiente_aprobacion' | 'aprobada' | 'rechazada'
export type PurchaseRequestType = 'puntual' | 'recurrente_anual'
export type PurchaseRequestDecision = 'aprobar' | 'rechazar'

export interface PurchaseRequestApproval {
  employeeId: string
  role: string
  date: string | null
}

export interface PurchaseRequestHistory {
  date: string
  from: string
  to: string
  comment: string | null
}

export interface PurchaseRequest {
  id: string
  companyId: string
  supplierId: string
  applicantId: string
  description: string
  amount: number
  costCenterId: string
  type: PurchaseRequestType
  state: PurchaseRequestState
  createdAt: string
  approvals: PurchaseRequestApproval[]
  history: PurchaseRequestHistory[]
}

export interface CreatePurchaseRequestInput {
  companyId: string
  supplierId: string
  description: string
  amount: number
  costCenterId: string
  type: PurchaseRequestType
}

export type RequestsApiErrorKind = 'network' | 'http' | 'invalid-response' | 'ambiguous'
const MUTATION_TIMEOUT_MS = 30_000

export class RequestsApiError extends Error {
  readonly kind: RequestsApiErrorKind
  readonly status?: number

  constructor(message: string, kind: RequestsApiErrorKind, status?: number) {
    super(message)
    this.name = 'RequestsApiError'
    this.kind = kind
    this.status = status
  }
}

export async function listPurchaseRequests(accessToken: string, state?: PurchaseRequestState): Promise<PurchaseRequest[]> {
  const query = state ? `?estado=${encodeURIComponent(state)}` : ''
  const payload = await requestJson(`${REQUESTS_ENDPOINT}${query}`, accessToken)
  if (!Array.isArray(payload)) {
    throw new RequestsApiError('El backend devolvió un listado de solicitudes no válido.', 'invalid-response')
  }
  return payload.map(normalizePurchaseRequest)
}

export async function getPurchaseRequest(accessToken: string, requestId: string): Promise<PurchaseRequest> {
  const payload = await requestJson(`${REQUESTS_ENDPOINT}/${encodeURIComponent(requestId)}`, accessToken)
  return normalizePurchaseRequest(payload)
}

export async function createPurchaseRequest(
  accessToken: string,
  input: CreatePurchaseRequestInput,
  idempotencyKey: string,
): Promise<PurchaseRequest> {
  const payload = await requestJson(REQUESTS_ENDPOINT, accessToken, {
    method: 'POST',
    body: {
      sociedad_id: input.companyId,
      proveedor_id: input.supplierId,
      descripcion: input.description,
      importe_sin_iva: input.amount,
      centro_coste: input.costCenterId,
      tipo: input.type,
    },
    idempotencyKey,
  })
  return normalizeMutationRequest(payload)
}

export async function decidePurchaseRequest(
  accessToken: string,
  requestId: string,
  decision: PurchaseRequestDecision,
  comment: string | null,
  idempotencyKey: string,
): Promise<PurchaseRequest> {
  const payload = await requestJson(`${REQUESTS_ENDPOINT}/${encodeURIComponent(requestId)}`, accessToken, {
    method: 'PATCH',
    body: { decision, comentario: comment },
    idempotencyKey,
  })
  return normalizeMutationRequest(payload)
}

export function createIdempotencyKey(operation: string): string {
  const random = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
  return `frontend-${operation}-${random}`
}

export function getRequestsErrorMessage(error: unknown): string {
  if (!(error instanceof RequestsApiError)) return 'No se pudo completar la operación de solicitudes.'
  if (error.kind === 'network') return 'No se pudo conectar con el backend. Comprueba que la API esté en ejecución.'
  if (error.kind === 'ambiguous') return `${error.message} Consulta el listado antes de volver a actuar; no se ha reintentado automáticamente.`
  if (error.status === 401) return 'La sesión ha caducado. Inicia sesión de nuevo.'
  if (error.status === 403) return 'No tienes permisos para realizar esta operación.'
  if (error.status === 404) return 'La solicitud o una referencia del ERP no existe.'
  if (error.status === 409) return 'La operación entra en conflicto con el estado actual o la clave de idempotencia.'
  if (error.status === 422) return 'Revisa los datos de la solicitud.'
  if (error.status === 503) return 'El ERP no está disponible temporalmente.'
  if (error.kind === 'invalid-response') return error.message
  return 'El backend no pudo completar la operación.'
}

interface RequestOptions {
  method?: 'POST' | 'PATCH'
  body?: Record<string, unknown>
  idempotencyKey?: string
}

async function requestJson(endpoint: string, accessToken: string, options: RequestOptions = {}): Promise<unknown> {
  const isMutation = options.method !== undefined
  const controller = isMutation ? new AbortController() : undefined
  let timedOut = false
  const timeoutId = controller
    ? globalThis.setTimeout(() => {
      timedOut = true
      controller.abort()
    }, MUTATION_TIMEOUT_MS)
    : undefined

  try {
    const response = await fetch(getApiUrl(endpoint), {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller?.signal,
    })

    let payload: unknown
    try {
      payload = await readJson(response)
    } catch (error) {
      if (isMutation && response.ok && error instanceof RequestsApiError) {
        throw new RequestsApiError('El backend respondió, pero no se pudo confirmar el resultado.', 'ambiguous', response.status)
      }
      throw error
    }
    if (!response.ok) {
      const detail = isRecord(payload) && typeof payload.detail === 'string' ? payload.detail : ''
      const ambiguous = (response.status === 409 && detail.includes('reconciliación'))
        || (isMutation && response.status >= 500)
      throw new RequestsApiError(
        detail || getRequestsErrorMessage(new RequestsApiError('', 'http', response.status)),
        ambiguous ? 'ambiguous' : 'http',
        response.status,
      )
    }
    return payload
  } catch (error) {
    if (error instanceof RequestsApiError) throw error
    if (isMutation) {
      throw new RequestsApiError(
        timedOut
          ? 'Se agotó el tiempo de espera; comprueba el listado antes de volver a actuar.'
          : 'La conexión se interrumpió y no se pudo confirmar el resultado; comprueba el listado antes de volver a actuar.',
        'ambiguous',
      )
    }
    throw new RequestsApiError('No se pudo conectar con el backend.', 'network')
  } finally {
    if (timeoutId !== undefined) globalThis.clearTimeout(timeoutId)
  }
}

function normalizeMutationRequest(payload: unknown): PurchaseRequest {
  try {
    return normalizePurchaseRequest(payload)
  } catch (error) {
    if (error instanceof RequestsApiError && error.kind === 'invalid-response') {
      throw new RequestsApiError('La operación pudo registrarse, pero la respuesta no se pudo validar.', 'ambiguous', error.status)
    }
    throw error
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    if (response.status === 204) return null
    throw new RequestsApiError('El backend devolvió una respuesta no válida.', 'invalid-response', response.status)
  }
}

function normalizePurchaseRequest(value: unknown): PurchaseRequest {
  if (!isRecord(value)
    || !isNonEmptyString(value.id)
    || !isNonEmptyString(value.sociedad_id)
    || !isNonEmptyString(value.proveedor_id)
    || !isNonEmptyString(value.solicitante_id)
    || !isNonEmptyString(value.descripcion)
    || !isAmount(value.importe_sin_iva)
    || !isNonEmptyString(value.centro_coste)
    || !isPurchaseRequestType(value.tipo)
    || !isPurchaseRequestState(value.estado)
    || !isNonEmptyString(value.creada_en)) {
    throw new RequestsApiError('El backend devolvió una solicitud no válida.', 'invalid-response')
  }

  if (value.aprobaciones !== undefined && !Array.isArray(value.aprobaciones)) {
    throw new RequestsApiError('El backend devolvió aprobaciones no válidas.', 'invalid-response')
  }
  if (value.historial !== undefined && !Array.isArray(value.historial)) {
    throw new RequestsApiError('El backend devolvió un historial no válido.', 'invalid-response')
  }

  return {
    id: value.id,
    companyId: value.sociedad_id,
    supplierId: value.proveedor_id,
    applicantId: value.solicitante_id,
    description: value.descripcion,
    amount: Number(value.importe_sin_iva),
    costCenterId: value.centro_coste,
    type: value.tipo,
    state: value.estado,
    createdAt: value.creada_en,
    approvals: (value.aprobaciones ?? []).map(normalizeApproval),
    history: (value.historial ?? []).map(normalizeHistory),
  }
}

function normalizeApproval(value: unknown): PurchaseRequestApproval {
  if (!isRecord(value) || !isNonEmptyString(value.empleado_id) || !isNonEmptyString(value.rol)
    || (value.fecha !== null && value.fecha !== undefined && !isNonEmptyString(value.fecha))) {
    throw new RequestsApiError('El backend devolvió una aprobación no válida.', 'invalid-response')
  }
  return { employeeId: value.empleado_id, role: value.rol, date: value.fecha ?? null }
}

function normalizeHistory(value: unknown): PurchaseRequestHistory {
  if (!isRecord(value) || !isNonEmptyString(value.fecha) || !isNonEmptyString(value.de)
    || !isNonEmptyString(value.a) || (value.comentario !== null && value.comentario !== undefined && typeof value.comentario !== 'string')) {
    throw new RequestsApiError('El backend devolvió un historial no válido.', 'invalid-response')
  }
  return { date: value.fecha, from: value.de, to: value.a, comment: value.comentario ?? null }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isAmount(value: unknown): value is number | string {
  if (isFiniteNumber(value)) return value > 0
  if (typeof value !== 'string' || value.trim() === '') return false
  const amount = Number(value)
  return Number.isFinite(amount) && amount > 0
}

function isPurchaseRequestState(value: unknown): value is PurchaseRequestState {
  return value === 'registrada' || value === 'pendiente_aprobacion' || value === 'aprobada' || value === 'rechazada'
}

function isPurchaseRequestType(value: unknown): value is PurchaseRequestType {
  return value === 'puntual' || value === 'recurrente_anual'
}
