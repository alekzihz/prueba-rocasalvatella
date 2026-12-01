export type ProcurementPeriod = 'puntual' | 'recurrente_anual'

export interface ProcurementDraft {
  providerId: string
  description: string
  amount: string
  periodicity: ProcurementPeriod
  companyId: string
  costCenterId: string
}

export type ProcurementField = keyof ProcurementDraft
export type ProcurementErrors = Partial<Record<ProcurementField, string>>

export interface ApprovalRequirement {
  role: 'comprador' | 'legal'
  label: string
  reason: string
}

export function parseProcurementAmount(value: string): number {
  const raw = value.trim().replace(/\s/g, '')
  const normalized = raw.includes(',') && raw.includes('.')
    ? raw.replace(/\./g, '').replace(',', '.')
    : raw.replace(',', '.')
  if (!normalized) return Number.NaN
  return Number(normalized)
}

export function validateProcurementDraft(draft: ProcurementDraft): ProcurementErrors {
  const errors: ProcurementErrors = {}
  const amount = parseProcurementAmount(draft.amount)

  if (!draft.providerId) errors.providerId = 'Selecciona un proveedor.'
  if (draft.description.trim().length < 3 || draft.description.trim().length > 500) {
    errors.description = 'Describe la necesidad entre 3 y 500 caracteres.'
  }
  if (!Number.isFinite(amount) || amount <= 0) errors.amount = 'Indica un importe mayor que 0.'
  if (!draft.companyId) errors.companyId = 'Selecciona una sociedad.'
  if (!draft.costCenterId) errors.costCenterId = 'Selecciona un centro de coste.'

  return errors
}

export function getRequiredApprovals(amount: number, supplierHomologated: boolean): ApprovalRequirement[] {
  const requirements: ApprovalRequirement[] = []

  if (!supplierHomologated) {
    requirements.push({
      role: 'comprador',
      label: 'Compras',
      reason: 'El proveedor no está homologado.',
    })
  } else if (amount > 10_000) {
    requirements.push({
      role: 'comprador',
      label: 'Compras',
      reason: 'El importe supera 10.000 €.',
    })
  }

  if (amount > 50_000) {
    requirements.push({
      role: 'legal',
      label: 'Legal',
      reason: 'El importe supera 50.000 €.',
    })
  }

  return requirements
}

export function formatAmount(value: number): string {
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(value)
}
