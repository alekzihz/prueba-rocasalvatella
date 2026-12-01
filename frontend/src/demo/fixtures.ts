import type { ContractExtraction, ContractUploadResult } from '../types/contracts'

export type DemoRole = 'solicitante' | 'comprador' | 'legal'

export interface DemoUser {
  name: string
  email: string
  roleLabel: string
  company: string
}

export interface DemoContract {
  id: string
  documentName: string
  provider: string
  cif: string
  object: string
  annualAmount: string
  validity: string
  extraction: 'Completa' | 'Incompleta' | 'Error OCR'
  reserved: boolean
}

export interface DemoPurchaseRequest {
  id: string
  provider: string
  description: string
  amount: string
  status: 'Pendiente' | 'Aprobada' | 'Rechazada' | 'En revisión'
  approvals: string
}

export const demoUsers: Record<DemoRole, DemoUser> = {
  solicitante: {
    name: 'Carlos Méndez',
    email: 'carlos.mendez@brezo-logistica.es',
    roleLabel: 'Solicitante',
    company: 'Brezo Logística S.A.',
  },
  comprador: {
    name: 'Elena Navarro',
    email: 'elena.navarro@brezo-logistica.es',
    roleLabel: 'Comprador',
    company: 'Brezo Logística S.A.',
  },
  legal: {
    name: 'Marta Torres',
    email: 'marta.torres@brezo-logistica.es',
    roleLabel: 'Legal',
    company: 'Brezo Logística S.A.',
  },
}

export const demoContracts: DemoContract[] = [
  {
    id: 'CTR-2026-041',
    documentName: 'Contrato_Marco_TIN_2026.pdf',
    provider: 'Transportes Ibéricos Norte S.L.',
    cif: 'B-84920145',
    object: 'Servicios logísticos',
    annualAmount: '142.500,00 €',
    validity: '01/03/2026 — 28/02/2027',
    extraction: 'Completa',
    reserved: true,
  },
  {
    id: 'CTR-2026-039',
    documentName: 'Contrato_SGA_Iberia_2026.pdf',
    provider: 'Sistemas SGA Iberia S.A.',
    cif: 'A-28410932',
    object: 'Licencias de trazabilidad',
    annualAmount: '86.400,00 €',
    validity: '15/01/2026 — 14/01/2027',
    extraction: 'Incompleta',
    reserved: true,
  },
  {
    id: 'CTR-2026-034',
    documentName: 'Contrato_Operador_Portuario_2026.pdf',
    provider: 'Operador Portuario Algeciras',
    cif: 'B-11938201',
    object: 'Operación portuaria',
    annualAmount: 'No especificado',
    validity: '01/05/2026 — 30/04/2027',
    extraction: 'Error OCR',
    reserved: true,
  },
  {
    id: 'CTR-2025-118',
    documentName: 'Contrato_Frio_Industrial_2025.pdf',
    provider: 'Frío Industrial Aragón S.L.',
    cif: 'B-50392814',
    object: 'Mantenimiento de instalaciones',
    annualAmount: '54.000,00 €',
    validity: '01/12/2025 — 30/11/2026',
    extraction: 'Completa',
    reserved: true,
  },
]

export const demoPurchaseRequests: DemoPurchaseRequest[] = [
  {
    id: 'SOL-2026-892',
    provider: 'Flota Eléctrica Levante S.L.',
    description: 'Renting de 12 furgonetas para reparto urbano',
    amount: '64.800,00 €',
    status: 'Pendiente',
    approvals: '1 / 3 etapas',
  },
  {
    id: 'SOL-2026-891',
    provider: 'Sistemas SGA Iberia S.A.',
    description: 'Licencias anuales del módulo de trazabilidad',
    amount: '28.450,00 €',
    status: 'Aprobada',
    approvals: '2 / 2 etapas',
  },
  {
    id: 'SOL-2026-889',
    provider: 'Embalajes Sostenibles Norte',
    description: 'Suministro de palés reciclados para Q1 2027',
    amount: '14.200,00 €',
    status: 'En revisión',
    approvals: '1 / 2 etapas',
  },
  {
    id: 'SOL-2026-885',
    provider: 'Consultoría Aduanera Sur',
    description: 'Auditoría del despacho del puerto de Algeciras',
    amount: '9.600,00 €',
    status: 'Rechazada',
    approvals: 'Detenida en Compras',
  },
]

export const demoExtraction: ContractExtraction = {
  provider: 'Transportes Ibéricos Norte S.L.',
  cif: 'B-84920145',
  contractObject: 'Servicios logísticos para distribución nacional',
  annualAmountWithoutVat: 142500,
  startDate: '01/03/2026',
  endDate: '28/02/2027',
  automaticRenewal: true,
  penalties: 'Penalización del 2 % si el SLA baja del 97 %.',
}

export const demoUploadResult: ContractUploadResult = {
  documentId: null,
  status: 'demo-preview',
  persisted: null,
  extraction: demoExtraction,
  raw: null,
}
