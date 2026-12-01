import { describe, expect, it } from 'vitest'
import {
  formatAmount,
  getRequiredApprovals,
  parseProcurementAmount,
  validateProcurementDraft,
} from './procurement'

describe('reglas visuales de solicitudes', () => {
  it('valida el borrador local sin depender de la API', () => {
    expect(validateProcurementDraft({
      providerId: '',
      description: 'x',
      amount: '0',
      periodicity: 'puntual',
      companyId: '',
      costCenterId: '',
    })).toEqual({
      providerId: 'Selecciona un proveedor.',
      description: 'Describe la necesidad entre 3 y 500 caracteres.',
      amount: 'Indica un importe mayor que 0.',
      companyId: 'Selecciona una sociedad.',
      costCenterId: 'Selecciona un centro de coste.',
    })
  })

  it('acepta importes con coma para la evaluación del resumen', () => {
    expect(parseProcurementAmount('12.500,50')).toBe(12500.5)
    expect(parseProcurementAmount('12500,50')).toBe(12500.5)
  })

  it('aplica los umbrales de aprobación a proveedores homologados', () => {
    expect(getRequiredApprovals(10_000, true)).toEqual([])
    expect(getRequiredApprovals(10_000.01, true).map((item) => item.role)).toEqual(['comprador'])
    expect(getRequiredApprovals(50_000, true).map((item) => item.role)).toEqual(['comprador'])
    expect(getRequiredApprovals(50_000.01, true).map((item) => item.role)).toEqual(['comprador', 'legal'])
  })

  it('exige Compras para proveedores no homologados con cualquier importe', () => {
    expect(getRequiredApprovals(100, false)).toEqual([{
      role: 'comprador',
      label: 'Compras',
      reason: 'El proveedor no está homologado.',
    }])
  })

  it('formatea el importe con la convención española', () => {
    expect(formatAmount(14200)).toContain('14.200,00')
    expect(formatAmount(14200)).toContain('€')
  })
})
