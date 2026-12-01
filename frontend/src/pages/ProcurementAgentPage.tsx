import type { FormEvent, ReactNode } from 'react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { PageFrame } from '../components/layout/PageFrame'
import { demoCompanies, demoCostCenters, demoSuppliers } from '../demo/fixtures'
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
import { useAuthStore } from '../stores/auth-store'

type ProcurementPhase = 'draft' | 'review' | 'confirming' | 'success' | 'error' | 'ambiguous'

const emptyDraft: ProcurementDraft = {
  providerId: '',
  description: '',
  amount: '',
  periodicity: 'puntual',
  companyId: '',
  costCenterId: '',
}

export function ProcurementAgentPage() {
  const accessToken = useAuthStore((state) => state.accessToken)
  const [draft, setDraft] = useState<ProcurementDraft>(emptyDraft)
  const [errors, setErrors] = useState<ProcurementErrors>({})
  const [phase, setPhase] = useState<ProcurementPhase>('draft')
  const [operationMessage, setOperationMessage] = useState<string | null>(null)
  const [createdRequest, setCreatedRequest] = useState<PurchaseRequest | null>(null)

  const supplier = demoSuppliers.find((item) => item.id === draft.providerId)
  const company = demoCompanies.find((item) => item.id === draft.companyId)
  const costCenter = demoCostCenters.find((item) => item.id === draft.costCenterId)
  const availableCostCenters = demoCostCenters.filter((item) => item.companyId === draft.companyId)
  const amount = parseProcurementAmount(draft.amount)
  const approvals = supplier && Number.isFinite(amount) && amount > 0
    ? getRequiredApprovals(amount, supplier.homologated)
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
    const nextErrors = validateProcurementDraft(draft)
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
    if (!accessToken) {
      setPhase('error')
      setOperationMessage('La sesión ha caducado. Inicia sesión de nuevo.')
      return
    }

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

      {phase === 'draft' ? (
        <form className="panel-card procurement-form" noValidate onSubmit={reviewDraft}>
          <div className="panel-heading"><div><p className="eyebrow">Solicitud ERP</p><h2>Datos de la necesidad</h2></div><span className="panel-meta">Validación final en backend</span></div>
          <div className="form-grid">
            <FormField error={errors.providerId} label="Proveedor" name="procurement-provider">
              <select aria-describedby={errors.providerId ? 'procurement-provider-error' : undefined} aria-invalid={Boolean(errors.providerId)} id="procurement-provider" onChange={(event) => updateDraft({ providerId: event.target.value })} value={draft.providerId}>
                <option value="">Selecciona un proveedor</option>
                {demoSuppliers.map((item) => <option key={item.id} value={item.id}>{item.name}{item.homologated ? ' · Homologado' : ' · Pendiente de homologación'}</option>)}
              </select>
            </FormField>
            <div className="form-help">Identificadores y referencias del catálogo ERP del entorno.</div>
            <FormField error={errors.description} label="Necesidad de compra" name="procurement-description">
              <textarea aria-describedby={errors.description ? 'procurement-description-error' : undefined} aria-invalid={Boolean(errors.description)} id="procurement-description" maxLength={500} onChange={(event) => updateDraft({ description: event.target.value })} placeholder="Describe el bien o servicio que necesitas" value={draft.description} />
              <span className="field-counter">{draft.description.length}/500</span>
            </FormField>
            <FormField error={errors.amount} label="Importe sin IVA" name="procurement-amount">
              <div className="input-with-suffix"><input aria-describedby={errors.amount ? 'procurement-amount-error' : 'procurement-amount-help'} aria-invalid={Boolean(errors.amount)} id="procurement-amount" inputMode="decimal" min="0.01" onChange={(event) => updateDraft({ amount: event.target.value })} placeholder="0,00" step="0.01" type="number" value={draft.amount} /><span>EUR</span></div>
              <span className="form-help" id="procurement-amount-help">Si es recurrente, indica el importe anual.</span>
            </FormField>
            <FormField error={undefined} label="Periodicidad" name="procurement-periodicity">
              <select id="procurement-periodicity" onChange={(event) => updateDraft({ periodicity: event.target.value as ProcurementDraft['periodicity'] })} value={draft.periodicity}>
                <option value="puntual">Puntual</option>
                <option value="recurrente_anual">Recurrente anual</option>
              </select>
            </FormField>
            <FormField error={errors.companyId} label="Sociedad" name="procurement-company">
              <select aria-describedby={errors.companyId ? 'procurement-company-error' : undefined} aria-invalid={Boolean(errors.companyId)} id="procurement-company" onChange={(event) => updateDraft({ companyId: event.target.value, costCenterId: '' })} value={draft.companyId}>
                <option value="">Selecciona una sociedad</option>
                {demoCompanies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </FormField>
            <FormField error={errors.costCenterId} label="Centro de coste" name="procurement-cost-center">
              <select aria-describedby={errors.costCenterId ? 'procurement-cost-center-error' : undefined} aria-invalid={Boolean(errors.costCenterId)} disabled={!draft.companyId} id="procurement-cost-center" onChange={(event) => updateDraft({ costCenterId: event.target.value })} value={draft.costCenterId}>
                <option value="">Selecciona un centro de coste</option>
                {availableCostCenters.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.code}</option>)}
              </select>
            </FormField>
          </div>
          {supplier && Number.isFinite(amount) && amount > 0 ? <ApprovalPreview approvals={approvals} supplierHomologated={supplier.homologated} /> : <div className="procurement-info" role="status">Completa proveedor e importe para ver una evaluación preliminar. El backend hará la evaluación definitiva.</div>}
          {Object.keys(errors).length > 0 ? <div className="form-error-summary" role="alert">Revisa los campos marcados antes de continuar.</div> : null}
          <div className="form-actions"><Link className="button button-ghost" to="/solicitudes">Cancelar</Link><button className="button button-primary" type="submit">Revisar resumen</button></div>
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
            <SummaryItem label="Proveedor" value={supplier?.name ?? 'No disponible'} />
            <SummaryItem label="Importe" value={formatAmount(amount)} mono />
            <SummaryItem label="Periodicidad" value={draft.periodicity === 'puntual' ? 'Puntual' : 'Recurrente anual'} />
            <SummaryItem label="Sociedad" value={company?.name ?? 'No disponible'} />
            <SummaryItem label="Centro de coste" value={costCenter ? `${costCenter.name} · ${costCenter.code}` : 'No disponible'} />
            <SummaryItem label="Necesidad" value={draft.description} />
          </div>
          <ApprovalPreview approvals={approvals} supplierHomologated={Boolean(supplier?.homologated)} />
          <div className="procurement-confirmation-note"><strong>Confirmación explícita</strong><span>La confirmación enviará una única mutación autenticada al backend con una clave de idempotencia.</span></div>
          <div className="form-actions"><button className="button button-ghost" onClick={editDraft} type="button">Editar borrador</button><button className="button button-primary" onClick={confirmDraft} type="button">Confirmar solicitud</button></div>
        </section>
      )}

      <ConfirmDialog
        confirmClassName="button-primary"
        confirmLabel="Sí, registrar solicitud"
        description="La solicitud se enviará al backend y podrá quedar registrada o pendiente de aprobación según la política aplicada en el ERP."
        busy={phase === 'confirming'}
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
