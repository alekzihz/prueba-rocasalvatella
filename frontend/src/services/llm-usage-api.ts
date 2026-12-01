import { LLM_USAGE_ENDPOINT, getApiUrl } from '../config'

export interface LlmUsageSummary {
  calls: number
  callsWithTokens: number
  inputTokens: number | null
  outputTokens: number | null
  totalTokens: number | null
  averageLatencyMs: number | null
  errors: number
  estimatedCost: number | null
}

export interface LlmUsageByUser extends LlmUsageSummary {
  employeeId: string
  email: string
  role: string
}

export interface LlmUsageDashboard {
  periodStart: string | null
  periodEnd: string | null
  own: LlmUsageSummary
  global: LlmUsageSummary | null
  byUser: LlmUsageByUser[] | null
}

export type LlmUsageApiErrorKind = 'network' | 'http' | 'invalid-response'

export class LlmUsageApiError extends Error {
  readonly kind: LlmUsageApiErrorKind
  readonly status?: number

  constructor(message: string, kind: LlmUsageApiErrorKind, status?: number) {
    super(message)
    this.name = 'LlmUsageApiError'
    this.kind = kind
    this.status = status
  }
}

export async function getLlmUsage(accessToken: string): Promise<LlmUsageDashboard> {
  let response: Response
  try {
    response = await fetch(getApiUrl(LLM_USAGE_ENDPOINT), {
      headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` },
    })
  } catch {
    throw new LlmUsageApiError('No se pudo conectar con las métricas de IA.', 'network')
  }

  if (!response.ok) {
    throw new LlmUsageApiError(getUsageErrorMessage(response.status), 'http', response.status)
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new LlmUsageApiError('Las métricas de IA devolvieron una respuesta no válida.', 'invalid-response', response.status)
  }

  return normalizeDashboard(payload)
}

export function getUsageErrorMessage(status: number): string {
  if (status === 401) return 'La sesión ha caducado. Inicia sesión de nuevo.'
  if (status === 403) return 'No tienes permisos para consultar estas métricas.'
  if (status === 503) return 'Las métricas de IA no están disponibles todavía.'
  return 'No se pudieron cargar las métricas de IA.'
}

function normalizeDashboard(value: unknown): LlmUsageDashboard {
  if (!isRecord(value)) throw invalidResponse()

  const periodStart = normalizeNullableDate(value.desde)
  const periodEnd = normalizeNullableDate(value.hasta)
  const own = normalizeSummary(value.propio)
  const global = value.global === null || value.global === undefined ? null : normalizeSummary(value.global)
  let byUser: LlmUsageByUser[] | null = null
  if (value.por_usuario !== null && value.por_usuario !== undefined) {
    if (!Array.isArray(value.por_usuario)) throw invalidResponse()
    byUser = value.por_usuario.map(normalizeUserSummary)
  }

  return { periodStart, periodEnd, own, global, byUser }
}

function normalizeSummary(value: unknown): LlmUsageSummary {
  if (!isRecord(value)
    || !isNonNegativeInteger(value.llamadas)
    || !isNonNegativeInteger(value.llamadas_con_tokens)
    || !isNullableNonNegativeInteger(value.tokens_entrada)
    || !isNullableNonNegativeInteger(value.tokens_salida)
    || !isNullableNonNegativeInteger(value.tokens_totales)
    || !isNullableNonNegativeNumber(value.latencia_media_ms)
    || !isNonNegativeInteger(value.errores)
    || !isNullableNonNegativeNumber(value.coste_estimado)) {
    throw invalidResponse()
  }

  return {
    calls: value.llamadas,
    callsWithTokens: value.llamadas_con_tokens,
    inputTokens: value.tokens_entrada,
    outputTokens: value.tokens_salida,
    totalTokens: value.tokens_totales,
    averageLatencyMs: value.latencia_media_ms,
    errors: value.errores,
    estimatedCost: value.coste_estimado,
  }
}

function normalizeUserSummary(value: unknown): LlmUsageByUser {
  if (!isRecord(value) || !isNonEmptyString(value.empleado_id) || !isNonEmptyString(value.email) || !isNonEmptyString(value.rol)) {
    throw invalidResponse()
  }
  return {
    ...normalizeSummary(value),
    employeeId: value.empleado_id,
    email: value.email,
    role: value.rol,
  }
}

function invalidResponse(): LlmUsageApiError {
  return new LlmUsageApiError('Las métricas de IA devolvieron una respuesta no válida.', 'invalid-response')
}

function normalizeNullableDate(value: unknown): string | null {
  if (value === undefined || value === null) return null
  if (!isNonEmptyString(value) || Number.isNaN(new Date(value).getTime())) throw invalidResponse()
  return value
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

function isNullableNonNegativeInteger(value: unknown): value is number | null {
  return value === null || isNonNegativeInteger(value)
}

function isNullableNonNegativeNumber(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value) && value >= 0)
}
