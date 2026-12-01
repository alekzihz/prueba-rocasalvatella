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
  providerId: string
  provider: string
  description: string
  amount: string
  amountValue: number
  periodicity: 'Puntual' | 'Recurrente anual'
  company: string
  costCenter: string
  supplierHomologated: boolean
  createdAt: string
  status: 'Pendiente' | 'Aprobada' | 'Rechazada' | 'En revisión'
  approvals: string
  approvalSteps: DemoApprovalStep[]
  timeline: DemoTimelineEvent[]
}

export interface DemoApprovalStep {
  id: string
  role: 'comprador' | 'legal'
  label: string
  status: 'completada' | 'pendiente' | 'rechazada' | 'bloqueada'
  actor?: string
  date?: string
}

export interface DemoTimelineEvent {
  id: string
  label: string
  detail: string
  date: string
  status: 'completed' | 'current' | 'upcoming' | 'rejected'
}

export interface DemoSupplier {
  id: string
  name: string
  cif: string
  homologated: boolean
}

export interface DemoCompany {
  id: string
  name: string
}

export interface DemoCostCenter {
  id: string
  companyId: string
  name: string
  code: string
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
    providerId: 'prov-flota',
    provider: 'Flota Eléctrica Levante S.L.',
    description: 'Renting de 12 furgonetas para reparto urbano',
    amount: '64.800,00 €',
    amountValue: 64800,
    periodicity: 'Recurrente anual',
    company: 'Brezo Logística S.A.',
    costCenter: 'Operaciones · CC-LOG-01',
    supplierHomologated: true,
    createdAt: '2026-12-01T10:15:00+01:00',
    status: 'Pendiente',
    approvals: '1 / 3 etapas',
    approvalSteps: [
      { id: 'sol-892-comprador', role: 'comprador', label: 'Aprobación de Compras', status: 'pendiente' },
      { id: 'sol-892-legal', role: 'legal', label: 'Revisión Legal', status: 'bloqueada' },
    ],
    timeline: [
      { id: 'sol-892-created', label: 'Solicitud creada', detail: 'Registrada por Carlos Méndez', date: '01 dic 2026 · 10:15', status: 'completed' },
      { id: 'sol-892-policy', label: 'Evaluación de política', detail: 'Requiere Compras y Legal por importe anual', date: '01 dic 2026 · 10:16', status: 'completed' },
      { id: 'sol-892-buyer', label: 'Aprobación de Compras', detail: 'Pendiente de Elena Navarro', date: 'Pendiente', status: 'current' },
      { id: 'sol-892-legal', label: 'Revisión Legal', detail: 'Se habilita tras Compras', date: 'Bloqueada', status: 'upcoming' },
    ],
  },
  {
    id: 'SOL-2026-891',
    providerId: 'prov-sga',
    provider: 'Sistemas SGA Iberia S.A.',
    description: 'Licencias anuales del módulo de trazabilidad',
    amount: '28.450,00 €',
    amountValue: 28450,
    periodicity: 'Recurrente anual',
    company: 'Brezo Logística S.A.',
    costCenter: 'Tecnología · CC-TIC-02',
    supplierHomologated: true,
    createdAt: '2026-11-28T16:40:00+01:00',
    status: 'Aprobada',
    approvals: '2 / 2 etapas',
    approvalSteps: [
      { id: 'sol-891-comprador', role: 'comprador', label: 'Aprobación de Compras', status: 'completada', actor: 'Elena Navarro', date: '28 nov 2026' },
      { id: 'sol-891-legal', role: 'legal', label: 'Revisión Legal', status: 'completada', actor: 'Marta Torres', date: '29 nov 2026' },
    ],
    timeline: [
      { id: 'sol-891-created', label: 'Solicitud creada', detail: 'Registrada por Carlos Méndez', date: '28 nov 2026 · 16:40', status: 'completed' },
      { id: 'sol-891-buyer', label: 'Aprobación de Compras', detail: 'Aprobada por Elena Navarro', date: '28 nov 2026 · 17:05', status: 'completed' },
      { id: 'sol-891-legal', label: 'Revisión Legal', detail: 'Aprobada por Marta Torres', date: '29 nov 2026 · 09:20', status: 'completed' },
      { id: 'sol-891-approved', label: 'Solicitud aprobada', detail: 'Lista para registro en ERP', date: '29 nov 2026 · 09:20', status: 'completed' },
    ],
  },
  {
    id: 'SOL-2026-889',
    providerId: 'prov-embalajes',
    provider: 'Embalajes Sostenibles Norte',
    description: 'Suministro de palés reciclados para Q1 2027',
    amount: '14.200,00 €',
    amountValue: 14200,
    periodicity: 'Puntual',
    company: 'Brezo Logística S.A.',
    costCenter: 'Almacén · CC-ALM-03',
    supplierHomologated: false,
    createdAt: '2026-11-25T11:10:00+01:00',
    status: 'En revisión',
    approvals: '1 / 2 etapas',
    approvalSteps: [
      { id: 'sol-889-comprador', role: 'comprador', label: 'Aprobación de Compras', status: 'pendiente' },
      { id: 'sol-889-legal', role: 'legal', label: 'Revisión Legal', status: 'bloqueada' },
    ],
    timeline: [
      { id: 'sol-889-created', label: 'Solicitud creada', detail: 'Registrada por Carlos Méndez', date: '25 nov 2026 · 11:10', status: 'completed' },
      { id: 'sol-889-provider', label: 'Proveedor pendiente de homologación', detail: 'Compras debe revisar el proveedor', date: '25 nov 2026 · 11:11', status: 'current' },
      { id: 'sol-889-buyer', label: 'Aprobación de Compras', detail: 'Pendiente de Elena Navarro', date: 'Pendiente', status: 'upcoming' },
    ],
  },
  {
    id: 'SOL-2026-885',
    providerId: 'prov-consultoria',
    provider: 'Consultoría Aduanera Sur',
    description: 'Auditoría del despacho del puerto de Algeciras',
    amount: '9.600,00 €',
    amountValue: 9600,
    periodicity: 'Puntual',
    company: 'Brezo Logística S.A.',
    costCenter: 'Operaciones · CC-LOG-01',
    supplierHomologated: true,
    createdAt: '2026-11-20T08:30:00+01:00',
    status: 'Rechazada',
    approvals: 'Detenida en Compras',
    approvalSteps: [
      { id: 'sol-885-comprador', role: 'comprador', label: 'Aprobación de Compras', status: 'rechazada', actor: 'Elena Navarro', date: '20 nov 2026' },
    ],
    timeline: [
      { id: 'sol-885-created', label: 'Solicitud creada', detail: 'Registrada por Carlos Méndez', date: '20 nov 2026 · 08:30', status: 'completed' },
      { id: 'sol-885-buyer', label: 'Aprobación de Compras', detail: 'Rechazada por Elena Navarro', date: '20 nov 2026 · 09:02', status: 'rejected' },
      { id: 'sol-885-rejected', label: 'Solicitud rechazada', detail: 'Falta documentación de necesidad', date: '20 nov 2026 · 09:02', status: 'rejected' },
    ],
  },
]

export const demoSuppliers: DemoSupplier[] = [
  { id: 'P-1001', name: 'Transportes Ribera del Tajo, S.L.', cif: 'B45219876', homologated: true },
  { id: 'P-1002', name: 'Datacentro Norte Servicios Cloud, S.A.', cif: 'A48771023', homologated: true },
  { id: 'P-1005', name: 'Kavala Consultores Asociados, S.L.', cif: 'B66120934', homologated: false },
  { id: 'P-1007', name: 'Suministros Industriales Mena, S.L.', cif: 'B47332190', homologated: true },
]

export const demoCompanies: DemoCompany[] = [
  { id: 'BL', name: 'Brezo Logística, S.A.' },
]

export const demoCostCenters: DemoCostCenter[] = [
  { id: 'CC-OPS', companyId: 'BL', name: 'Operaciones de almacén', code: 'CC-OPS' },
  { id: 'CC-FLOTA', companyId: 'BL', name: 'Flota y transporte', code: 'CC-FLOTA' },
  { id: 'CC-IT', companyId: 'BL', name: 'Sistemas', code: 'CC-IT' },
  { id: 'CC-GEN', companyId: 'BL', name: 'Servicios generales', code: 'CC-GEN' },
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
