import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { PageFrame } from '../components/layout/PageFrame'
import {
  decidePurchaseRequest,
  getRequestsErrorMessage,
  listPurchaseRequests,
  type PurchaseRequest,
  type PurchaseRequestDecision,
  type PurchaseRequestState,
  RequestsApiError,
} from '../services/requests-api'
import { useAuthStore } from '../stores/auth-store'

type RequestFilter = 'todas' | 'pendientes' | 'aprobadas' | 'rechazadas'

const filters: Array<{ id: RequestFilter; label: string }> = [
  { id: 'todas', label: 'Todas' },
  { id: 'pendientes', label: 'Pendientes' },
  { id: 'aprobadas', label: 'Aprobadas' },
  { id: 'rechazadas', label: 'Rechazadas' },
]

export function RequestsPage() {
  const accessToken = useAuthStore((state) => state.accessToken)
  const role = useAuthStore((state) => state.user?.role)
  const [requests, setRequests] = useState<PurchaseRequest[]>([])
  const [activeFilter, setActiveFilter] = useState<RequestFilter>('todas')
  const [search, setSearch] = useState('')
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null)
  const [pendingAction, setPendingAction] = useState<{ action: PurchaseRequestDecision; request: PurchaseRequest } | null>(null)
  const [loading, setLoading] = useState(true)
  const [mutating, setMutating] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)
  const [ambiguous, setAmbiguous] = useState(false)

  useEffect(() => {
    let cancelled = false
    if (!accessToken) {
      setLoading(false)
      return
    }

    setLoading(true)
    setErrorMessage(null)
    void listPurchaseRequests(accessToken)
      .then((result) => {
        if (cancelled) return
        setRequests(result)
        setSelectedRequestId((current) => current && result.some((item) => item.id === current) ? current : result[0]?.id ?? null)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setErrorMessage(getRequestsErrorMessage(error))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [accessToken])

  const normalizedSearch = search.trim().toLowerCase()
  const visibleRequests = useMemo(() => requests.filter((request) => {
    const matchesFilter = activeFilter === 'todas'
      || (activeFilter === 'pendientes' && ['registrada', 'pendiente_aprobacion'].includes(request.state))
      || (activeFilter === 'aprobadas' && request.state === 'aprobada')
      || (activeFilter === 'rechazadas' && request.state === 'rechazada')
    const matchesSearch = !normalizedSearch
      || request.id.toLowerCase().includes(normalizedSearch)
      || request.supplierId.toLowerCase().includes(normalizedSearch)
      || request.description.toLowerCase().includes(normalizedSearch)
    return matchesFilter && matchesSearch
  }), [activeFilter, normalizedSearch, requests])

  const selectedRequest = visibleRequests.find((request) => request.id === selectedRequestId) ?? visibleRequests[0] ?? null
  const canReview = Boolean(selectedRequest && (role === 'comprador' || role === 'legal') && !isFinalState(selectedRequest.state))

  function retryLoading(): void {
    if (!accessToken) return
    setLoading(true)
    setErrorMessage(null)
    void listPurchaseRequests(accessToken)
      .then((result) => {
        setRequests(result)
        setSelectedRequestId((current) => current && result.some((item) => item.id === current) ? current : result[0]?.id ?? null)
      })
      .catch((error: unknown) => setErrorMessage(getRequestsErrorMessage(error)))
      .finally(() => setLoading(false))
  }

  function openReviewAction(action: PurchaseRequestDecision): void {
    if (!selectedRequest || !canReview) return
    setFeedbackMessage(null)
    setAmbiguous(false)
    setPendingAction({ action, request: selectedRequest })
  }

  async function confirmReviewAction(): Promise<void> {
    if (!accessToken || !pendingAction) return
    setMutating(true)
    setFeedbackMessage(null)
    setAmbiguous(false)
    try {
      const updated = await decidePurchaseRequest(
        accessToken,
        pendingAction.request.id,
        pendingAction.action,
        null,
        `frontend-decision-${pendingAction.request.id}-${Date.now()}`,
      )
      setRequests((current) => current.map((request) => request.id === updated.id ? updated : request))
      setSelectedRequestId(updated.id)
      setPendingAction(null)
      setFeedbackMessage(`La solicitud ${updated.id} se ha actualizado en el backend.`)
    } catch (error: unknown) {
      setAmbiguous(error instanceof RequestsApiError && error.kind === 'ambiguous')
      setFeedbackMessage(getRequestsErrorMessage(error))
      setPendingAction(null)
    } finally {
      setMutating(false)
    }
  }

  return (
    <PageFrame
      actions={<Link className="button button-primary" to="/intelligence/gestionar">Nueva solicitud</Link>}
      description="Consulta expedientes del ERP, revisa su trazabilidad y ejecuta decisiones autorizadas."
      eyebrow="Compras"
      title="Solicitudes de compra"
    >
      {feedbackMessage ? <div className={`feedback ${ambiguous ? 'feedback-service' : 'feedback-success'}`} role="status"><p>{feedbackMessage}</p></div> : null}
      {errorMessage ? <div className="feedback feedback-service" role="alert"><p>{errorMessage}</p><button className="button button-ghost button-small" onClick={retryLoading} type="button">Volver a cargar</button></div> : null}
      <div className="request-list-layout">
        <section className="panel-card table-card" aria-labelledby="requests-table-title">
          <div className="panel-heading request-list-heading">
            <div><h2 id="requests-table-title">Expedientes</h2><span className="panel-meta">{loading ? 'Consultando…' : `${visibleRequests.length} de ${requests.length} solicitudes`}</span></div>
            <label className="request-search-label">
              <span className="sr-only">Buscar solicitudes</span>
              <input aria-label="Buscar solicitudes" className="table-search" onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por ID o proveedor" type="search" value={search} />
            </label>
          </div>
          <div aria-label="Filtrar solicitudes" className="filter-tabs" role="tablist">
            {filters.map((filter) => <button aria-selected={activeFilter === filter.id} className={`filter-tab${activeFilter === filter.id ? ' filter-tab-active' : ''}`} key={filter.id} onClick={() => setActiveFilter(filter.id)} role="tab" type="button">{filter.label} ({countForFilter(requests, filter.id)})</button>)}
          </div>
          {loading ? <div className="empty-state" role="status">Consultando…</div> : visibleRequests.length ? (
            <div className="table-scroll">
              <table>
                <caption className="sr-only">Solicitudes de compra del ERP</caption>
                <thead><tr><th>ID ERP</th><th>Proveedor</th><th>Importe</th><th>Estado</th><th>Aprobaciones</th></tr></thead>
                <tbody>{visibleRequests.map((request) => (
                  <tr className={selectedRequest?.id === request.id ? 'request-row-selected' : undefined} key={request.id}>
                    <td><button className="table-link mono" onClick={() => setSelectedRequestId(request.id)} type="button">{request.id}</button></td>
                    <td><strong>{request.supplierId}</strong><small>{request.description}</small></td>
                    <td className="mono">{formatAmount(request.amount)}</td>
                    <td><span className={`status-badge ${getRequestStatusClass(request.state)}`}>{getRequestStateLabel(request.state)}</span></td>
                    <td>{request.approvals.length ? `${request.approvals.length} registrada${request.approvals.length === 1 ? '' : 's'}` : 'Sin aprobaciones'}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <div className="empty-state">No hay solicitudes que coincidan con los filtros actuales.</div>}
        </section>

        {selectedRequest ? <RequestDetail request={selectedRequest} canReview={canReview} onAction={openReviewAction} onClose={() => setSelectedRequestId(null)} /> : (
          <section className="panel-card request-detail-empty"><h2>Selecciona una solicitud</h2><p>Elige un expediente para consultar los datos confirmados por el backend.</p></section>
        )}
      </div>

      <ConfirmDialog
        busy={mutating}
        busyLabel="Enviando al backend…"
        confirmClassName={pendingAction?.action === 'aprobar' ? 'button-primary' : 'button-danger'}
        confirmLabel={pendingAction?.action === 'aprobar' ? 'Aprobar solicitud' : 'Rechazar solicitud'}
        description={pendingAction ? `Vas a ${pendingAction.action === 'aprobar' ? 'aprobar' : 'rechazar'} «${pendingAction.request.id}». La decisión se validará de nuevo en el backend.` : ''}
        onCancel={() => { if (!mutating) setPendingAction(null) }}
        onConfirm={() => { void confirmReviewAction() }}
        open={pendingAction !== null}
        title="Confirmar decisión"
      />
    </PageFrame>
  )
}

interface RequestDetailProps {
  request: PurchaseRequest
  canReview: boolean
  onAction: (action: PurchaseRequestDecision) => void
  onClose: () => void
}

function RequestDetail({ request, canReview, onAction, onClose }: RequestDetailProps) {
  return (
    <aside className="panel-card request-detail" aria-labelledby="request-detail-title">
      <div className="panel-heading">
        <div><p className="eyebrow">Detalle confirmado</p><h2 id="request-detail-title">{request.id}</h2></div>
        <span className={`status-badge ${getRequestStatusClass(request.state)}`}>{getRequestStateLabel(request.state)}</span>
        <button aria-label="Cerrar detalle" className="button button-ghost button-small" onClick={onClose} type="button">Cerrar</button>
      </div>
      <div className="request-detail-provider"><strong>{request.supplierId}</strong><span>Proveedor ERP · sociedad {request.companyId}</span></div>
      <dl className="detail-fields request-fields">
        <div><dt>Necesidad</dt><dd>{request.description}</dd></div>
        <div><dt>Importe sin IVA</dt><dd className="mono">{formatAmount(request.amount)}</dd></div>
        <div><dt>Periodicidad</dt><dd>{request.type === 'puntual' ? 'Puntual' : 'Recurrente anual'}</dd></div>
        <div><dt>Solicitante</dt><dd className="mono">{request.applicantId}</dd></div>
        <div><dt>Centro de coste</dt><dd className="mono">{request.costCenterId}</dd></div>
        <div><dt>Creada</dt><dd>{formatDate(request.createdAt)}</dd></div>
      </dl>
      <section className="request-detail-section" aria-labelledby="request-approvals-title">
        <div className="panel-heading"><div><p className="eyebrow">Control de aprobación</p><h3 id="request-approvals-title">Aprobaciones registradas</h3></div></div>
        {request.state === 'pendiente_aprobacion' ? <p className="request-action-hint" role="status">La solicitud continúa pendiente. El estado cambiará a aprobada cuando el backend confirme todas las aprobaciones requeridas.</p> : null}
        {request.approvals.length ? <ul className="approval-list">{request.approvals.map((approval) => <li className="approval-list-item" key={`${approval.role}-${approval.employeeId}`}><span className="approval-dot approval-completada" aria-hidden="true" /><div><strong>{approval.role === 'comprador' ? 'Compras' : 'Legal'}</strong><small>{approval.employeeId}{approval.date ? ` · ${formatDate(approval.date)}` : ''}</small></div><span className="status-badge status-indexado">Registrada</span></li>)}</ul> : <p className="request-action-hint">El ERP todavía no registra aprobaciones para esta solicitud.</p>}
      </section>
      <section className="request-detail-section" aria-labelledby="request-timeline-title">
        <div className="panel-heading"><div><p className="eyebrow">Trazabilidad</p><h3 id="request-timeline-title">Línea temporal</h3></div></div>
        <ol className="request-timeline">
          <li className="timeline-item timeline-completed"><span className="timeline-marker" aria-hidden="true" /><div><strong>Solicitud creada</strong><small>Registrada por {request.applicantId}</small><time>{formatDate(request.createdAt)}</time></div></li>
          {request.history.map((event, index) => <li className={`timeline-item ${event.to === 'rechazada' ? 'timeline-rejected' : 'timeline-completed'}`} key={`${event.date}-${index}`}><span className="timeline-marker" aria-hidden="true" /><div><strong>{getRequestStateLabel(event.to)}</strong><small>{event.from} → {event.to}{event.comment ? ` · ${event.comment}` : ''}</small><time>{formatDate(event.date)}</time></div></li>)}
        </ol>
      </section>
      <div className="request-actions">
        {canReview ? <><p className="request-action-hint">La autorización final corresponde al backend según tu sesión.</p><div className="dialog-actions"><button className="button button-danger" onClick={() => onAction('rechazar')} type="button">Rechazar</button><button className="button button-primary" onClick={() => onAction('aprobar')} type="button">Aprobar</button></div></> : <p className="request-action-hint">La revisión está reservada a Compras o Legal y el backend volverá a validar el orden de aprobación.</p>}
      </div>
    </aside>
  )
}

function countForFilter(requests: PurchaseRequest[], filter: RequestFilter): number {
  if (filter === 'todas') return requests.length
  if (filter === 'pendientes') return requests.filter((request) => ['registrada', 'pendiente_aprobacion'].includes(request.state)).length
  if (filter === 'aprobadas') return requests.filter((request) => request.state === 'aprobada').length
  return requests.filter((request) => request.state === 'rechazada').length
}

function getRequestStateLabel(state: string): string {
  if (state === 'registrada') return 'Registrada'
  if (state === 'pendiente_aprobacion') return 'Pendiente de aprobación'
  if (state === 'aprobada') return 'Aprobada'
  return 'Rechazada'
}

function getRequestStatusClass(state: PurchaseRequestState): string {
  if (state === 'aprobada') return 'status-indexado'
  if (state === 'rechazada') return 'status-rechazada'
  if (state === 'pendiente_aprobacion') return 'status-preparado'
  return 'status-pendiente'
}

function isFinalState(state: PurchaseRequestState): boolean {
  return state === 'aprobada' || state === 'rechazada'
}

function formatAmount(value: number): string {
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(value)
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
