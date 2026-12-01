import { getHttpErrorMessage, normalizeContractUploadResponse } from './contracts-api'

describe('normalizeContractUploadResponse', () => {
  it('maps the proposed service shape without inventing missing fields', () => {
    const result = normalizeContractUploadResponse({
      document_id: 'doc-123',
      persisted: true,
      status: 'completed',
      extraction: {
        proveedor: 'Proveedor S.A.',
        cif: 'B12345678',
        importe_anual_sin_iva: 12500,
        renovacion_automatica: false,
      },
    })

    expect(result.documentId).toBe('doc-123')
    expect(result.persisted).toBe(true)
    expect(result.extraction.provider).toBe('Proveedor S.A.')
    expect(result.extraction.annualAmountWithoutVat).toBe(12500)
    expect(result.extraction.automaticRenewal).toBe(false)
    expect(result.extraction.contractObject).toBeNull()
    expect(result.extraction.penalties).toBeNull()
  })

  it('supports a nested data response and keeps persistence unknown when absent', () => {
    const result = normalizeContractUploadResponse({
      data: {
        document: { id: 'doc-456', status: 'processed' },
        contract: { objeto: 'Mantenimiento de flota' },
      },
    })

    expect(result.documentId).toBe('doc-456')
    expect(result.status).toBe('processed')
    expect(result.persisted).toBeNull()
    expect(result.extraction.contractObject).toBe('Mantenimiento de flota')
    expect(result.extraction.provider).toBeNull()
  })

  it('falls back to a later alias when an earlier alias is null', () => {
    const result = normalizeContractUploadResponse({
      extraction: { provider: null, proveedor: 'Proveedor alternativo' },
    })

    expect(result.extraction.provider).toBe('Proveedor alternativo')
  })

  it('maps the numeric document id returned by the document endpoint', () => {
    const result = normalizeContractUploadResponse({ id: 42, nombre: 'contrato.pdf', tipo: 'contrato' })

    expect(result.documentId).toBe('42')
    expect(result.extraction.provider).toBeNull()
    expect(result.persisted).toBeNull()
  })

  it('rejects a non-object response', () => {
    expect(() => normalizeContractUploadResponse([])).toThrow()
  })

  it('maps HTTP failures to actionable messages', () => {
    expect(getHttpErrorMessage(401)).toBe('No tienes autorización para subir contratos.')
    expect(getHttpErrorMessage(413)).toBe('El servicio rechazó el archivo por superar su límite de tamaño.')
    expect(getHttpErrorMessage(422)).toBe(
      'El archivo ya existe. El contenido de cada documento debe ser único; selecciona otro archivo.',
    )
    expect(getHttpErrorMessage(409)).toBe(getHttpErrorMessage(422))
    expect(getHttpErrorMessage(503)).toBe('El servicio no pudo procesar el contrato.')
  })
})
