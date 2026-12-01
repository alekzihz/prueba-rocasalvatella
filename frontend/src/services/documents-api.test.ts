import {
  deleteDocument,
  downloadDocument,
  extractDocument,
  getDocument,
  getDocumentExtraction,
  getDocumentsErrorMessage,
  indexDocument,
  listAllDocuments,
} from './documents-api'

describe('documents-api', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('loads all documents with the bearer token', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify([{ id: 7, nombre: 'politica-compras.pdf', tipo: 'politica', estado: 'preparado' }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await expect(listAllDocuments('token-123')).resolves.toEqual([
      { id: 7, name: 'politica-compras.pdf', type: 'politica', status: 'pendiente' },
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

  it('deletes a document with the bearer token', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }))

    await expect(deleteDocument('token-123', 7)).resolves.toBeUndefined()
    expect(fetch).toHaveBeenCalledWith('/api/v1/documentos/7', {
      method: 'DELETE',
      headers: { Accept: 'application/json', Authorization: 'Bearer token-123' },
    })
  })

  it('reports delete authorization errors', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 403 }))

    await expect(deleteDocument('token-123', 7)).rejects.toMatchObject({
      kind: 'http',
      status: 403,
      message: 'No tienes permisos para gestionar este documento.',
    })
  })

  it('loads one document by id', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ id: 7, nombre: 'politica.pdf', tipo: 'politica', estado: 'pendiente' }), { status: 200 }),
    )

    await expect(getDocument('token-123', 7)).resolves.toEqual({ id: 7, name: 'politica.pdf', type: 'politica', status: 'pendiente' })
    expect(fetch).toHaveBeenCalledWith('/api/v1/documentos/7', {
      headers: { Accept: 'application/json', Authorization: 'Bearer token-123' },
    })
  })

  it('keeps older document responses without state as pending', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ id: 8, nombre: 'politica-antigua.pdf', tipo: 'politica' }), { status: 200 }),
    )

    await expect(getDocument('token-123', 8)).resolves.toMatchObject({
      id: 8,
      type: 'politica',
      status: 'pendiente',
    })
  })

  it('downloads one document as a PDF blob', async () => {
    const pdf = new Blob(['%PDF-1.4'], { type: 'application/pdf' })
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(pdf, { status: 200 }))

    await expect(downloadDocument('token-123', 7)).resolves.toBeInstanceOf(Blob)
    expect(fetch).toHaveBeenCalledWith('/api/v1/documentos/7/archivo', {
      headers: { Accept: 'application/pdf', Authorization: 'Bearer token-123' },
    })
  })

  it('starts document indexing and maps its result', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ id: 7, estado: 'indexado' }), { status: 200 }),
    )

    await expect(indexDocument('token-123', 7)).resolves.toEqual({ id: 7, status: 'indexado' })
    expect(fetch).toHaveBeenCalledWith('/api/v1/documentos/7/indexar', {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: 'Bearer token-123' },
    })
  })

  it('extracts and maps contract fields with evidence', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({
        proveedor: 'Proveedor A',
        cif: 'B12345678',
        objeto: 'Mantenimiento',
        importe_anual_sin_iva: 12000,
        fecha_inicio: '2026-01-01',
        fecha_fin: '2027-01-01',
        renovacion_automatica: false,
        penalizaciones: 'Sin penalización',
        estado_revision: 'pendiente',
        referencias: { proveedor: { documento_id: 7, pagina: 1, fragmento: 'Proveedor A', sha256: 'a'.repeat(64) } },
      }), { status: 200 }),
    )

    await expect(extractDocument('token-123', 7)).resolves.toMatchObject({
      provider: 'Proveedor A',
      annualAmountWithoutVat: '12000',
      automaticRenewal: false,
      references: { proveedor: { documentId: 7, page: 1 } },
    })
    expect(fetch).toHaveBeenCalledWith('/api/v1/documentos/7/extraer', {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: 'Bearer token-123' },
    })
  })

  it('loads a saved contract extraction', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({
        proveedor: null, cif: null, objeto: null, importe_anual_sin_iva: null,
        fecha_inicio: null, fecha_fin: null, renovacion_automatica: null,
        penalizaciones: null, estado_revision: 'pendiente', referencias: {},
      }), { status: 200 }),
    )

    await expect(getDocumentExtraction('token-123', 7)).resolves.toMatchObject({
      provider: null,
      reviewStatus: 'pendiente',
      references: {},
    })
    expect(fetch).toHaveBeenCalledWith('/api/v1/documentos/7/extraccion', {
      headers: { Accept: 'application/json', Authorization: 'Bearer token-123' },
    })
  })
})
