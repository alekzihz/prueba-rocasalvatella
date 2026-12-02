import type { FormEvent, ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { PageFrame } from '../components/layout/PageFrame'
import {
  formatAmount,
  getRequiredApprovals,
  parseProcurementAmount,
  validateProcurementDraft,
  type ProcurementDraft,
  type ProcurementErrors,
} from '../lib/procurement'
import {
  createIdempotencyKey,
  createPurchaseRequest,
  getRequestsErrorMessage,
  RequestsApiError,
  type PurchaseRequest,
} from '../services/requests-api'
import { listErpCostCenters, listErpSuppliers, type ErpCostCenter, type ErpSupplier } from '../services/erp-catalog-api'
import { useAuthStore } from '../stores/auth-store'

type ProcurementPhase = 'draft' | 'review' | 'confirming' | 'success' | 'error' | 'ambiguous'
const SOCIEDAD_ERP = { id: 'BL', name: 'Brezo Logística, S.A.' }

const emptyDraft: ProcurementDraft = {
  providerId: '',
  description: '',
  amount: '',
  periodicity: 'puntual',
  companyId: SOCIEDAD_ERP.id,
  costCenterId: '',
}

export function ProcurementAgentPage() {
  const accessToken = useAuthStore((state) => state.accessToken)
  const user = useAuthStore((state) => state.user)
  const [suppliers, setSuppliers] = useState<ErpSupplier[]>([])
  const [costCenters, setCostCenters] = useState<ErpCostCenter[]>([])
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [catalogRetry, setCatalogRetry] = useState(0)
  const [draft, setDraft] = useState<ProcurementDraft>(emptyDraft)
  const [errors, setErrors] = useState<ProcurementErrors>({})
  const [phase, setPhase] = useState<ProcurementPhase>('draft')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [operationMessage, setOperationMessage] = useState<string | null>(null)
  const [createdRequest, setCreatedRequest] = useState<PurchaseRequest | null>(null)

  useEffect(() => {
    let active = true
    if (!accessToken) {
      setCatalogLoading(false)
      setCatalogError('La sesión ha caducado. Inicia sesión de nuevo.')
      return () => { active = false }
    }
    setCatalogLoading(true)
    setCatalogError(null)
    void Promise.all([listErpSuppliers(accessToken), listErpCostCenters(accessToken)])
      .then(([supplierData, centerData]) => {
        if (!active) return
        setSuppliers(supplierData)
        setCostCenters(centerData)
      })
      .catch((reason: unknown) => {
        if (active) setCatalogError(reason instanceof Error ? reason.message : 'No se pudieron cargar los catálogos del ERP.')
      })
      .finally(() => { if (active) setCatalogLoading(false) })
    return () => { active = false }
  }, [accessToken, catalogRetry])

  const supplier = suppliers.find((item) => item.id === draft.providerId)
  const company = SOCIEDAD_ERP
  const costCenter = costCenters.find((item) => item.id === draft.costCenterId)
  const availableCostCenters = costCenters.filter((item) => item.sociedad_id === draft.companyId)
  const amount = parseProcurementAmount(draft.amount)
  const approvals = supplier && Number.isFinite(amount) && amount > 0
    ? getRequiredApprovals(amount, supplier.homologado)
    : []

  function updateDraft(patch: Partial<ProcurementDraft>): void {
    setDraft((current) => ({ ...current, ...patch }))
    setErrors((current) => {
      const next = { ...current }
      Object.keys(patch).forEach((key) => { delete next[key as keyof ProcurementErrors] })
      return next
    })
    setOperationMessage(null)
  }

  function reviewDraft(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (catalogLoading || catalogError) return
    const nextErrors = validateProcurementDraft(draft)
    if (draft.providerId && (!supplier || supplier.sociedad_id !== draft.companyId)) {
      nextErrors.providerId = 'Selecciona un proveedor vigente de la sociedad del catálogo ERP.'
    }
    if (draft.costCenterId && (!costCenter || costCenter.sociedad_id !== draft.companyId)) {
      nextErrors.costCenterId = 'Selecciona un centro de coste vigente de la sociedad del catálogo ERP.'
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      setPhase('draft')
      return
    }
    setPhase('review')
  }

  function confirmDraft(): void {
    setOperationMessage(null)
    setPhase('confirming')
  }

  async function finalizeOperation(): Promise<void> {
    if (isSubmitting) return
    if (!accessToken) {
      setPhase('error')
      setOperationMessage('La sesión ha caducado. Inicia sesión de nuevo.')
      return
    }

    setIsSubmitting(true)
    try {
      const request = await createPurchaseRequest(accessToken, {
        companyId: draft.companyId,
        supplierId: draft.providerId,
        description: draft.description.trim(),
        amount,
        costCenterId: draft.costCenterId,
        type: draft.periodicity,
      }, createIdempotencyKey('create-request'))
      setCreatedRequest(request)
      setPhase('success')
      setOperationMessage(null)
    } catch (error: unknown) {
      setPhase(error instanceof RequestsApiError && error.kind === 'ambiguous' ? 'ambiguous' : 'error')
      setOperationMessage(getRequestsErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  function editDraft(): void {
    setPhase('draft')
    setOperationMessage(null)
    setCreatedRequest(null)
  }

  return (
    <PageFrame
      actions={<Link className="button button-ghost" to="/solicitudes">Ver solicitudes</Link>}
      description="Prepara y registra una solicitud en el ERP con validación local y confirmación explícita."
      eyebrow="Brezo Intelligence · Gestión"
      title="Nueva solicitud de compra"
    >
      <div className="procurement-steps" aria-label="Estado del flujo">
        <span className={phase === 'draft' ? 'procurement-step-active' : ''}>1. Datos</span>
        <span className={phase === 'review' || phase === 'confirming' ? 'procurement-step-active' : ''}>2. Resumen</span>
        <span className={phase === 'success' || phase === 'error' || phase === 'ambiguous' ? 'procurement-step-active' : ''}>3. Confirmación</span>
      </div>
      {operationMessage ? <div className={`feedback ${phase === 'ambiguous' || phase === 'error' ? 'feedback-service' : 'feedback-info'}`} role={phase === 'error' ? 'alert' : 'status'}><p>{operationMessage}</p></div> : null}
      {catalogLoading ? <div className="feedback feedback-info" role="status"><p>Consultando proveedores y centros de coste del ERP…</p></div> : null}
      {catalogError ? <div className="feedback feedback-service" role="alert"><p>{catalogError}</p><button className="button button-secondary" onClick={() => setCatalogRetry((value) => value + 1)} type="button">Reintentar catálogos</button></div> : null}

      {phase === 'draft' ? (
        <form className="panel-card procurement-form" noValidate onSubmit={reviewDraft}>
          <div className="panel-heading"><div><p className="eyebrow">Solicitud ERP</p><h2>Datos de la necesidad</h2></div><span className="panel-meta">Validación final en backend</span></div>
          <div className="form-grid">
            <FormField error={errors.providerId} label="Proveedor" name="procurement-provider">
              <select aria-describedby={errors.providerId ? 'procurement-provider-error' : undefined} aria-invalid={Boolean(errors.providerId)} disabled={catalogLoading || Boolean(catalogError)} id="procurement-provider" onChange={(event) => updateDraft({ providerId: event.target.value })} value={draft.providerId}>
                <option value="">Selecciona un proveedor</option>
                {suppliers.map((item) => <option key={item.id} value={item.id}>{item.nombre}{item.homologado ? ' · Homologado' : ' · Pendiente de homologación'}</option>)}
              </select>
            </FormField>
            <div className="form-help">Proveedores cargados desde el catálogo ERP.</div>
            <FormField error={errors.description} label="Necesidad de compra" name="procurement-description">
              <textarea aria-describedby={errors.description ? 'procurement-description-error' : undefined} aria-invalid={Boolean(errors.description)} id="procurement-description" maxLength={500} onChange={(event) => updateDraft({ description: event.target.value })} placeholder="Describe el bien o servicio que necesitas" value={draft.description} />
              <span className="field-counter">{draft.description.length}/500</span>
            </FormField>
            <FormField error={errors.amount} label="Importe sin IVA" name="procurement-amount">
              <div className="input-with-suffix"><input aria-describedby={errors.amount ? 'procurement-amount-error' : 'procurement-amount-help'} aria-invalid={Boolean(errors.amount)} id="procurement-amount" inputMode="decimal" onChange={(event) => updateDraft({ amount: event.target.value })} placeholder="0,00" type="text" value={draft.amount} /><span>EUR</span></div>
              <span className="form-help" id="procurement-amount-help">Si es recurrente, indica el importe anual.</span>
            </FormField>
            <FormField error={undefined} label="Periodicidad" name="procurement-periodicity">
              <select id="procurement-periodicity" onChange={(event) => updateDraft({ periodicity: event.target.value as ProcurementDraft['periodicity'] })} value={draft.periodicity}>
                <option value="puntual">Puntual</option>
                <option value="recurrente_anual">Recurrente anual</option>
              </select>
            </FormField>
            <FormField error={errors.companyId} label="Sociedad" name="procurement-company">
              <input aria-describedby={errors.companyId ? 'procurement-company-error' : undefined} aria-invalid={Boolean(errors.companyId)} id="procurement-company" readOnly value={`${company.id} · ${company.name}`} />
            </FormField>
            <FormField error={errors.costCenterId} label="Centro de coste" name="procurement-cost-center">
              <select aria-describedby={errors.costCenterId ? 'procurement-cost-center-error' : undefined} aria-invalid={Boolean(errors.costCenterId)} disabled={catalogLoading || Boolean(catalogError) || !draft.companyId} id="procurement-cost-center" onChange={(event) => updateDraft({ costCenterId: event.target.value })} value={draft.costCenterId}>
                <option value="">Selecciona un centro de coste</option>
                {availableCostCenters.map((item) => <option key={item.id} value={item.id}>{item.nombre} · {item.id}</option>)}
              </select>
            </FormField>
          </div>
          {supplier && Number.isFinite(amount) && amount > 0 ? <ApprovalPreview approvals={approvals} supplierHomologated={supplier.homologado} /> : <div className="procurement-info" role="status">Completa proveedor e importe para ver una evaluación preliminar. El backend hará la evaluación definitiva.</div>}
          {Object.keys(errors).length > 0 ? <div className="form-error-summary" role="alert">Revisa los campos marcados antes de continuar.</div> : null}
          <div className="form-actions"><Link className="button button-ghost" to="/solicitudes">Cancelar</Link><button className="button button-primary" disabled={catalogLoading || Boolean(catalogError)} type="submit">Revisar resumen</button></div>
        </form>
      ) : phase === 'success' ? (
        <section className="panel-card procurement-blocked" aria-labelledby="procurement-success-title">
          <p className="eyebrow">Operación confirmada</p>
          <h2 id="procurement-success-title">Solicitud registrada en el ERP</h2>
          <p>{createdRequest ? `${createdRequest.id} · ${getRequestStateLabel(createdRequest.state)}` : 'El backend ha devuelto la solicitud creada.'}</p>
          <div className="form-actions"><Link className="button button-ghost" to="/solicitudes">Ver solicitudes</Link><button className="button button-primary" onClick={editDraft} type="button">Crear otra</button></div>
        </section>
      ) : phase === 'error' || phase === 'ambiguous' ? (
        <section className="panel-card procurement-blocked" aria-labelledby="procurement-operation-title">
          <p className="eyebrow">Estado de operación</p>
          <h2 id="procurement-operation-title">{phase === 'ambiguous' ? 'Resultado pendiente de reconciliación' : 'No se ha registrado la solicitud'}</h2>
          <p>{phase === 'ambiguous' ? 'No vuelvas a enviar la mutación automáticamente. Consulta el listado de solicitudes y sigue el procedimiento de reconciliación.' : 'Puedes corregir los datos y volver a revisar la solicitud.'}</p>
          <div className="form-actions"><Link className="button button-ghost" to="/solicitudes">Ver solicitudes</Link>{phase === 'error' ? <button className="button button-primary" onClick={editDraft} type="button">Editar datos</button> : null}</div>
        </section>
      ) : (
        <section className="panel-card procurement-review" aria-labelledby="procurement-review-title">
          <div className="panel-heading"><div><p className="eyebrow">Revisión previa</p><h2 id="procurement-review-title">Resumen de la solicitud</h2></div><span className="status-badge status-preparado">Pendiente de confirmación</span></div>
          <div className="procurement-summary-grid">
            <SummaryItem label="Sociedad" value={`${company.id} · ${company.name}`} />
            <SummaryItem label="Proveedor" value={supplier?.nombre ?? 'No disponible'} />
            <SummaryItem label="Solicitante" value={user?.employeeId ?? 'Sesión autenticada'} mono />
            <SummaryItem label="Importe" value={formatAmount(amount)} mono />
            <SummaryItem label="Periodicidad" value={draft.periodicity === 'puntual' ? 'Puntual' : 'Recurrente anual'} />
            <SummaryItem label="Centro de coste" value={costCenter ? `${costCenter.nombre} · ${costCenter.id}` : 'No disponible'} />
            <SummaryItem label="Necesidad" value={draft.description} />
          </div>
          <ApprovalPreview approvals={approvals} supplierHomologated={Boolean(supplier?.homologado)} />
          <div className="procurement-confirmation-note"><strong>Confirmación explícita</strong><span>El backend obtendrá el solicitante de la sesión y determinará el estado y las aprobaciones. Después enviará la solicitud al ERP con una clave de idempotencia.</span></div>
          <div className="form-actions"><button className="button button-ghost" onClick={editDraft} type="button">Editar borrador</button><button className="button button-primary" onClick={confirmDraft} type="button">Confirmar solicitud</button></div>
        </section>
      )}

      <ConfirmDialog
        confirmClassName="button-primary"
        confirmLabel="Sí, registrar solicitud"
        description="La solicitud se enviará al backend y podrá quedar registrada o pendiente de aprobación según la política aplicada en el ERP."
        busy={isSubmitting}
        busyLabel="Registrando en ERP…"
        onCancel={() => setPhase('review')}
        onConfirm={() => { void finalizeOperation() }}
        open={phase === 'confirming'}
        title="¿Registrar la solicitud?"
      />
    </PageFrame>
  )
}

interface FormFieldProps {
  label: string
  name: string
  error?: string
  children: ReactNode
}

function FormField({ label, name, error, children }: FormFieldProps) {
  return <label className="form-field" htmlFor={name}><span>{label}</span>{children}{error ? <small className="field-error" id={`${name}-error`}>{error}</small> : null}</label>
}

interface ApprovalPreviewProps {
  approvals: ReturnType<typeof getRequiredApprovals>
  supplierHomologated: boolean
}

function ApprovalPreview({ approvals, supplierHomologated }: ApprovalPreviewProps) {
  return <section className="approval-preview" aria-labelledby="approval-preview-title"><div className="panel-heading"><div><p className="eyebrow">Evaluación preliminar</p><h3 id="approval-preview-title">Aprobaciones orientativas</h3></div><span className="panel-meta">El backend decide</span></div>{approvals.length ? <ul className="approval-preview-list">{approvals.map((approval) => <li key={approval.role}><span className="approval-dot approval-pending" aria-hidden="true" /><div><strong>{approval.label}</strong><small>{approval.reason}</small></div></li>)}</ul> : <p className="procurement-info">Con estos datos no se anticipa una aprobación previa. El backend volverá a evaluar el acumulado y el estado del proveedor.</p>}{!supplierHomologated ? <p className="form-help">La homologación pendiente exige revisión de Compras con independencia del importe.</p> : null}</section>
}

interface SummaryItemProps {
  label: string
  value: string
  mono?: boolean
}

function SummaryItem({ label, value, mono = false }: SummaryItemProps) {
  return <div className="summary-item"><span>{label}</span><strong className={mono ? 'mono' : undefined}>{value}</strong></div>
}

function getRequestStateLabel(state: PurchaseRequest['state']): string {
  if (state === 'registrada') return 'Registrada'
  if (state === 'pendiente_aprobacion') return 'Pendiente de aprobación'
  if (state === 'aprobada') return 'Aprobada'
  return 'Rechazada'
}
