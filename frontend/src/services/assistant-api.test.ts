import { afterEach, describe, expect, it, vi } from 'vitest'
import { askAssistant, AssistantApiError, getAssistantErrorMessage, getAssistantHistory } from './assistant-api'

afterEach(() => vi.restoreAllMocks())

describe('assistant api', () => {
  it('envía la pregunta autenticada y normaliza la respuesta con citas', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      conversacion_id: 21,
      respuesta: 'El contrato contempla un 2 % de penalización.',
      citas: [{ documento_id: 7, pagina: 3, fragmento: '2 % de penalización', sha256: 'a'.repeat(64) }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))

    await expect(askAssistant('token', '¿Qué penalización hay?')).resolves.toEqual({
      conversationId: 21,
      answer: 'El contrato contempla un 2 % de penalización.',
      citations: [{ documentId: 7, page: 3, fragment: '2 % de penalización', sha256: 'a'.repeat(64) }],
    })
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/asistente/preguntar', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ pregunta: '¿Qué penalización hay?' }),
    }))
  })

  it('mantiene compatibilidad con respuestas antiguas sin citas', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      conversacion_id: 22,
      respuesta: 'No hay evidencia documental autorizada suficiente para responder.',
    }), { status: 200 }))

    await expect(askAssistant('token', 'Pregunta')).resolves.toMatchObject({
      conversationId: 22,
      citations: [],
    })
  })

  it('traduce errores HTTP y respuestas inválidas', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 503 }))
    await expect(askAssistant('token', 'Pregunta')).rejects.toMatchObject({
      kind: 'http',
      status: 503,
      message: 'El asistente no está configurado o no está disponible.',
    })

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }))
    await expect(askAssistant('token', 'Pregunta')).rejects.toBeInstanceOf(AssistantApiError)
    expect(getAssistantErrorMessage(403)).toContain('permisos')
  })

  it('carga únicamente el historial que devuelve el servidor para la sesión', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify([{
      conversacion_id: 8,
      pregunta: '¿Qué indica?',
      respuesta: 'La cláusula indica una revisión.',
      creado_en: '2026-12-01T17:00:00Z',
      citas: [{ documento_id: 3, pagina: 2, fragmento: 'Cláusula autorizada', sha256: 'a'.repeat(64) }],
    }]), { status: 200, headers: { 'Content-Type': 'application/json' } }))

    await expect(getAssistantHistory('token', 10)).resolves.toEqual([{
      conversationId: 8,
      question: '¿Qué indica?',
      answer: 'La cláusula indica una revisión.',
      createdAt: '2026-12-01T17:00:00Z',
      citations: [{ documentId: 3, page: 2, fragment: 'Cláusula autorizada', sha256: 'a'.repeat(64) }],
    }])
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/asistente/historial?limite=10', expect.objectContaining({
      headers: { Accept: 'application/json', Authorization: 'Bearer token' },
    }))
  })
})
