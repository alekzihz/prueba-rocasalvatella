import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createPurchaseRequest,
  decidePurchaseRequest,
  getRequestsErrorMessage,
  listPurchaseRequests,
  RequestsApiError,
} from './requests-api'

afterEach(() => vi.restoreAllMocks())

const requestPayload = {
  id: 'S-0001',
  sociedad_id: 'BL',
  proveedor_id: 'P-1001',
  solicitante_id: 'E-01',
  descripcion: 'Material de oficina',
  // FastAPI serializa Decimal como cadena en las respuestas del backend.
  importe_sin_iva: '1200',
  centro_coste: 'CC-OPS',
  tipo: 'puntual',
  estado: 'registrada',
  creada_en: '2026-12-01T18:00:00Z',
  aprobaciones: [],
  historial: [],
}

describe('requests-api', () => {
  it('carga y normaliza solicitudes con la sesión autenticada', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify([requestPayload]), { status: 200 }),
    )

    await expect(listPurchaseRequests('token')).resolves.toEqual([expect.objectContaining({
      id: 'S-0001', companyId: 'BL', supplierId: 'P-1001', amount: 1200, state: 'registrada',
    })])
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/solicitudes', {
      method: 'GET',
      headers: { Accept: 'application/json', Authorization: 'Bearer token' },
      body: undefined,
    })
  })

  it('envía el alta con la clave de idempotencia', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(requestPayload), { status: 201 }),
    )

    await createPurchaseRequest('token', {
      companyId: 'BL', supplierId: 'P-1001', description: 'Material de oficina',
      amount: 1200, costCenterId: 'CC-OPS', type: 'puntual',
    }, 'frontend-create-1')

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/solicitudes', expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ 'Idempotency-Key': 'frontend-create-1' }),
    }))
    const requestOptions = fetchMock.mock.calls[0]?.[1]
    expect(JSON.parse(String(requestOptions?.body))).toEqual({
      sociedad_id: 'BL', proveedor_id: 'P-1001', descripcion: 'Material de oficina',
      importe_sin_iva: 1200, centro_coste: 'CC-OPS', tipo: 'puntual',
    })
  })

  it('distingue una mutación ambigua y no la convierte en un reintento', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ detail: 'La operación ERP quedó pendiente de reconciliación manual' }), { status: 409 }),
    )

    await expect(decidePurchaseRequest('token', 'S-0001', 'aprobar', null, 'frontend-decision-1'))
      .rejects.toMatchObject({ kind: 'ambiguous', status: 409 })
    expect(getRequestsErrorMessage(new RequestsApiError('', 'ambiguous', 409))).toContain('no se ha reintentado')
  })
})
