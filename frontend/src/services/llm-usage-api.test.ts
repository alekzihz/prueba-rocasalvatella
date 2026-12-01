import { describe, expect, it, vi } from 'vitest'
import { getLlmUsage, LlmUsageApiError } from './llm-usage-api'

describe('llm usage api', () => {
  it('normalizes own and responsible summaries', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      desde: null,
      hasta: null,
      propio: {
        llamadas: 2,
        llamadas_con_tokens: 1,
        tokens_entrada: 10,
        tokens_salida: 8,
        tokens_totales: 18,
        latencia_media_ms: 120.5,
        errores: 1,
        coste_estimado: null,
      },
      global: {
        llamadas: 3,
        llamadas_con_tokens: 2,
        tokens_entrada: 20,
        tokens_salida: 16,
        tokens_totales: 36,
        latencia_media_ms: 90,
        errores: 1,
        coste_estimado: 0.02,
      },
      por_usuario: [{
        empleado_id: 'E-01',
        email: 'uno@example.invalid',
        rol: 'solicitante',
        llamadas: 2,
        llamadas_con_tokens: 1,
        tokens_entrada: 10,
        tokens_salida: 8,
        tokens_totales: 18,
        latencia_media_ms: 120.5,
        errores: 1,
        coste_estimado: null,
      }],
    }), { status: 200 })))

    await expect(getLlmUsage('token')).resolves.toMatchObject({
      own: { totalTokens: 18 },
      global: { estimatedCost: 0.02 },
      byUser: [{ employeeId: 'E-01', email: 'uno@example.invalid' }],
    })
  })

  it('does not accept malformed metrics', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ propio: {} }), { status: 200 })))

    await expect(getLlmUsage('token')).rejects.toBeInstanceOf(LlmUsageApiError)
  })
})
