import { getDocumentsErrorMessage, listAllDocuments } from './documents-api'

describe('documents-api', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('loads all documents with the bearer token', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify([{ id: 7, nombre: 'politica-compras.pdf', tipo: 'politica' }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await expect(listAllDocuments('token-123')).resolves.toEqual([
      { id: 7, name: 'politica-compras.pdf', type: 'politica' },
    ])
    expect(fetch).toHaveBeenCalledWith('/api/v1/documentos/all', {
      headers: { Accept: 'application/json', Authorization: 'Bearer token-123' },
    })
  })

  it('rejects invalid catalog entries', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify([{ id: '7', nombre: 'invalido.pdf', tipo: 'contrato' }]), { status: 200 }),
    )

    await expect(listAllDocuments('token-123')).rejects.toMatchObject({ kind: 'invalid-response' })
  })

  it('explains when the all-documents endpoint is not deployed', () => {
    expect(getDocumentsErrorMessage(404)).toBe('El endpoint de catálogo documental todavía no está disponible.')
  })
})
