export type ExtractionValue = string | number | boolean | null

export interface ContractExtraction {
  provider: ExtractionValue
  cif: ExtractionValue
  contractObject: ExtractionValue
  annualAmountWithoutVat: ExtractionValue
  startDate: ExtractionValue
  endDate: ExtractionValue
  automaticRenewal: ExtractionValue
  penalties: ExtractionValue
}

export interface ContractUploadResult {
  documentId: string | null
  status: string | null
  persisted: boolean | null
  extraction: ContractExtraction
  raw: unknown
}

export const EXTRACTION_FIELDS: ReadonlyArray<{
  key: keyof ContractExtraction
  label: string
  mono?: boolean
}> = [
  { key: 'provider', label: 'Proveedor' },
  { key: 'cif', label: 'CIF', mono: true },
  { key: 'contractObject', label: 'Objeto del contrato' },
  { key: 'annualAmountWithoutVat', label: 'Importe anual sin IVA', mono: true },
  { key: 'startDate', label: 'Fecha de inicio', mono: true },
  { key: 'endDate', label: 'Fecha de fin', mono: true },
  { key: 'automaticRenewal', label: 'Renovación automática' },
  { key: 'penalties', label: 'Penalizaciones' },
]
