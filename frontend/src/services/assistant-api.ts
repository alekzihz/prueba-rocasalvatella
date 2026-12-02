import { ASSISTANT_ASK_ENDPOINT, ASSISTANT_HISTORY_ENDPOINT, getApiUrl } from '../config'

export interface AssistantCitation {
  documentId?: number
  page?: number
  fragment: string
  sha256?: string
}

export interface AssistantAnswer {
  conversationId: number
  answer: string
  citations: AssistantCitation[]
}

export interface AssistantConversation extends AssistantAnswer {
  question: string
  createdAt: string
}

export type AssistantApiErrorKind = 'network' | 'http' | 'invalid-response'

export class AssistantApiError extends Error {
  readonly kind: AssistantApiErrorKind
  readonly status?: number

  constructor(message: string, kind: AssistantApiErrorKind, status?: number) {
    super(message)
    this.name = 'AssistantApiError'
    this.kind = kind
    this.status = status
  }
}

export async function askAssistant(accessToken: string, question: string): Promise<AssistantAnswer> {
  let response: Response

  try {
    response = await fetch(getApiUrl(ASSISTANT_ASK_ENDPOINT), {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ pregunta: question }),
    })
  } catch {
    throw new AssistantApiError('No se pudo conectar con el asistente.', 'network')
  }

  if (!response.ok) {
    throw new AssistantApiError(getAssistantErrorMessage(response.status), 'http', response.status)
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new AssistantApiError('El asistente devolvió una respuesta no válida.', 'invalid-response', response.status)
  }

  return normalizeAnswer(payload)
}

export async function getAssistantHistory(accessToken: string, limit = 20): Promise<AssistantConversation[]> {
  let response: Response

  try {
    response = await fetch(getApiUrl(`${ASSISTANT_HISTORY_ENDPOINT}?limite=${limit}`), {
      headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` },
    })
  } catch {
    throw new AssistantApiError('No se pudo conectar con el historial del asistente.', 'network')
  }

  if (!response.ok) {
    throw new AssistantApiError(getAssistantErrorMessage(response.status), 'http', response.status)
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new AssistantApiError('El asistente devolvió un historial no válido.', 'invalid-response', response.status)
  }

  if (!Array.isArray(payload)) {
    throw new AssistantApiError('El asistente devolvió un historial no válido.', 'invalid-response', response.status)
  }

  return payload.map(normalizeConversation)
}

export function getAssistantErrorMessage(status: number): string {
  if (status === 401) return 'La sesión ha caducado. Inicia sesión de nuevo.'
  if (status === 403) return 'No tienes permisos para consultar la documentación disponible.'
  if (status === 422) return 'La pregunta no es válida.'
  if (status === 502) return 'El proveedor del asistente no está disponible.'
  if (status === 503) return 'El asistente no está configurado o no está disponible.'
  return 'No se pudo completar la consulta.'
}

function normalizeAnswer(value: unknown): AssistantAnswer {
  if (!isRecord(value)
    || typeof value.conversacion_id !== 'number'
    || !isNonEmptyString(value.respuesta)) {
    throw new AssistantApiError('El asistente devolvió una respuesta no válida.', 'invalid-response')
  }

  return {
    conversationId: value.conversacion_id,
    answer: value.respuesta,
    citations: normalizeCitations(value.citas),
  }
}

function normalizeConversation(value: unknown): AssistantConversation {
  if (!isRecord(value) || !isNonEmptyString(value.pregunta) || !isNonEmptyString(value.creado_en)) {
    throw new AssistantApiError('El asistente devolvió un historial no válido.', 'invalid-response')
  }

  const answer = normalizeAnswer(value)
  return {
    ...answer,
    question: value.pregunta,
    createdAt: value.creado_en,
  }
}

function normalizeCitations(value: unknown): AssistantCitation[] {
  const rawCitations = value === undefined ? [] : value
  if (!Array.isArray(rawCitations)) {
    throw new AssistantApiError('El asistente devolvió citas no válidas.', 'invalid-response')
  }

  return rawCitations.map((citation) => {
    if (!isRecord(citation) || !isNonEmptyString(citation.fragmento)
      || (citation.documento_id !== undefined && typeof citation.documento_id !== 'number')
      || (citation.pagina !== undefined && typeof citation.pagina !== 'number')
      || (citation.sha256 !== undefined && !isNonEmptyString(citation.sha256))) {
      throw new AssistantApiError('El asistente devolvió citas no válidas.', 'invalid-response')
    }

    return {
      ...(typeof citation.documento_id === 'number' ? { documentId: citation.documento_id } : {}),
      ...(typeof citation.pagina === 'number' ? { page: citation.pagina } : {}),
      fragment: citation.fragmento,
      ...(typeof citation.sha256 === 'string' ? { sha256: citation.sha256 } : {}),
    }
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}
