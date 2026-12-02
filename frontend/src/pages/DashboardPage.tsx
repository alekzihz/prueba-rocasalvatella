import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ContractExpiryChart, RequestStatusChart, type ContractExpiryDatum, type RequestStatusDatum } from '../components/charts/DashboardCharts'
import { PageFrame } from '../components/layout/PageFrame'
import { getLlmUsage, LlmUsageApiError, type LlmUsageDashboard, type LlmUsageSummary } from '../services/llm-usage-api'
import { listAllDocuments, type DocumentRecord } from '../services/documents-api'
import { listPurchaseRequests, type PurchaseRequest } from '../services/requests-api'
import { listContractSummaries, type ContractSummary } from '../services/dashboard-api'
import { useAuthStore } from '../stores/auth-store'

export function DashboardPage() {
  const accessToken = useAuthStore((state) => state.accessToken)
  const user = useAuthStore((state) => state.user)
  const [usage, setUsage] = useState<LlmUsageDashboard | null>(null)
  const [usageLoading, setUsageLoading] = useState(false)
  const [usageError, setUsageError] = useState<string | null>(null)
  const [documents, setDocuments] = useState<DocumentRecord[]>([])
  const [requests, setRequests] = useState<PurchaseRequest[]>([])
  const [contracts, setContracts] = useState<ContractSummary[]>([])
  const [dashboardLoading, setDashboardLoading] = useState(true)
  const [dashboardError, setDashboardError] = useState<string | null>(null)
  const [contractsLoading, setContractsLoading] = useState(true)
  const [contractsError, setContractsError] = useState<string | null>(null)

  useEffect(() => {
    if (!accessToken) {
      setDashboardLoading(false)
      setDashboardError('Inicia sesión para consultar el resumen operativo.')
      setContractsLoading(false)
      setContractsError('Inicia sesión para consultar los vencimientos.')
      return
    }
    let active = true
    setDashboardLoading(true)
    setDashboardError(null)
    setContractsLoading(true)
    setContractsError(null)
    void Promise.all([listAllDocuments(accessToken), listPurchaseRequests(accessToken)]).then(([documentData, requestData]) => {
      if (!active) return
      setDocuments(documentData)
      setRequests(requestData)
    }).catch((caught: unknown) => {
      if (active) setDashboardError(caught instanceof Error ? caught.message : 'No se pudo cargar el resumen operativo.')
    }).finally(() => { if (active) setDashboardLoading(false) })
    void listContractSummaries(accessToken).then((contractData) => {
      if (active) setContracts(contractData)
    }).catch((caught: unknown) => {
      if (active) setContractsError(caught instanceof Error ? caught.message : 'No se pudieron consultar las fechas de los contratos.')
    }).finally(() => { if (active) setContractsLoading(false) })
    return () => { active = false }
  }, [accessToken])

  useEffect(() => {
    if (!accessToken) {
      setUsage(null)
      setUsageError(null)
      return
    }

    let active = true
    setUsageLoading(true)
    setUsageError(null)
    void getLlmUsage(accessToken)
      .then((result) => {
        if (active) setUsage(result)
      })
      .catch((caught: unknown) => {
        if (!active) return
        setUsageError(caught instanceof LlmUsageApiError ? caught.message : 'No se pudieron cargar las métricas de IA.')
      })
      .finally(() => {
        if (active) setUsageLoading(false)
      })

    return () => {
      active = false
    }
  }, [accessToken])

  const pendingRequests = requests.filter((request) => request.state === 'registrada' || request.state === 'pendiente_aprobacion')
  const approvedRequests = requests.filter((request) => request.state === 'aprobada')
  const requestStatusData = useMemo<RequestStatusDatum[]>(() => [
    { status: 'Registradas', value: requests.filter((request) => request.state === 'registrada').length, color: 0x8fa9c5 },
    { status: 'Pendientes', value: requests.filter((request) => request.state === 'pendiente_aprobacion').length, color: 0xd4b477 },
    { status: 'Aprobadas', value: requests.filter((request) => request.state === 'aprobada').length, color: 0x86b59a },
    { status: 'Rechazadas', value: requests.filter((request) => request.state === 'rechazada').length, color: 0xce8d8d },
  ], [requests])
  const expiryData = useMemo(() => buildExpiryData(contracts), [contracts])
  const recentRequests = requests.slice(0, 3)

  return (
    <PageFrame
      description="Resumen de contratos, solicitudes y actividad conectado a los datos del backend."
      eyebrow="Workspace"
      title="Control operativo"
      actions={null}
    >
      {dashboardError ? <div className="feedback feedback-service" role="alert"><p>{dashboardError}</p><button className="button button-ghost button-small" onClick={() => window.location.reload()} type="button">Volver a cargar</button></div> : null}
      <div className="kpi-grid" aria-live="polite">
        <Kpi label="Documentos" value={dashboardLoading ? '…' : dashboardError ? '—' : formatInteger(documents.length)} detail="Contratos y políticas cargados" />
        <Kpi label="Solicitudes" value={dashboardLoading ? '…' : dashboardError ? '—' : formatInteger(requests.length)} detail="Expedientes del ERP" />
        <Kpi label="Pendientes" value={dashboardLoading ? '…' : dashboardError ? '—' : formatInteger(pendingRequests.length)} detail="Registradas o pendientes de aprobación" />
        <Kpi label="Aprobadas" value={dashboardLoading ? '…' : dashboardError ? '—' : formatInteger(approvedRequests.length)} detail="Solicitudes aprobadas" />
      </div>
      <LlmUsagePanel loading={usageLoading} error={usageError} usage={usage} isResponsible={user?.role === 'responsable'} />
      <div className="quick-actions">
        <Link className="quick-action" to="/contratos/nuevo"><strong>Subir contrato</strong><span>Cargar documento PDF</span></Link>
        <Link className="quick-action" to="/intelligence/consultar"><strong>Consultar asistente</strong><span>Brezo Intelligence</span></Link>
        <Link className="quick-action" to="/intelligence/gestionar"><strong>Crear solicitud</strong><span>Preparar y enviar al ERP</span></Link>
      </div>
      <div className="dashboard-grid">
        <section className="panel-card" aria-labelledby="status-chart-title">
          <div className="panel-heading"><div><p className="eyebrow">ERP</p><h2 id="status-chart-title">Solicitudes por estado</h2></div><span className="panel-meta">{dashboardLoading ? 'Cargando…' : `${requests.length} expedientes`}</span></div>
          {dashboardLoading ? <div className="dashboard-feedback">Cargando solicitudes…</div> : dashboardError ? null : requests.length ? <RequestStatusChart data={requestStatusData} /> : <div className="dashboard-feedback">No hay solicitudes para mostrar.</div>}
        </section>
        <section className="panel-card" aria-labelledby="expiry-title">
          <div className="panel-heading"><div><p className="eyebrow">Contratos</p><h2 id="expiry-title">Próximos vencimientos</h2></div><span className="panel-meta">Próximos 6 meses</span></div>
          {contractsLoading ? <div className="dashboard-feedback">Cargando contratos…</div> : contractsError ? <div className="dashboard-feedback" role="alert">{contractsError}</div> : expiryData.length ? <ContractExpiryChart data={expiryData} /> : <div className="dashboard-feedback">No hay contratos con fecha de vencimiento en los próximos seis meses.</div>}
        </section>
      </div>
      <section className="panel-card recent-panel" aria-labelledby="recent-title">
        <div className="panel-heading"><div><p className="eyebrow">Actividad ERP</p><h2 id="recent-title">Solicitudes recientes</h2></div><Link className="text-link" to="/solicitudes">Ver todas</Link></div>
        {dashboardLoading ? <div className="dashboard-feedback">Cargando actividad…</div> : dashboardError ? null : recentRequests.length ? <div className="compact-list">{recentRequests.map((request) => <div className="compact-list-row" key={request.id}><span className="mono">{request.id}</span><strong>{request.supplierId} · {request.description}</strong><span>{labelRequestState(request.state)}</span></div>)}</div> : <div className="dashboard-feedback">Todavía no hay solicitudes registradas.</div>}
      </section>
    </PageFrame>
  )
}

function Kpi({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <article className="kpi-card"><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>
}

function buildExpiryData(contracts: ContractSummary[]): ContractExpiryDatum[] {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), 1)
  const end = new Date(now.getFullYear(), now.getMonth() + 6, 1)
  const counts = new Map<number, number>()
  for (const contract of contracts) {
    if (!contract.endDate) continue
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(contract.endDate)
    const date = match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : new Date(contract.endDate)
    if (Number.isNaN(date.getTime()) || date < start || date >= end) continue
    const month = new Date(date.getFullYear(), date.getMonth(), 1).getTime()
    counts.set(month, (counts.get(month) ?? 0) + 1)
  }
  if (!counts.size) return []
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth() + index, 1).getTime()
    return { date, value: counts.get(date) ?? 0 }
  })
}

function labelRequestState(state: PurchaseRequest['state']): string {
  if (state === 'registrada') return 'Registrada'
  if (state === 'pendiente_aprobacion') return 'Pendiente'
  if (state === 'aprobada') return 'Aprobada'
  return 'Rechazada'
}

function LlmUsagePanel({
  loading,
  error,
  usage,
  isResponsible,
}: {
  loading: boolean
  error: string | null
  usage: LlmUsageDashboard | null
  isResponsible: boolean
}) {
  return (
    <section className="panel-card usage-panel" aria-labelledby="llm-usage-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Métricas conectadas</p>
          <h2 id="llm-usage-title">Consumo del asistente IA</h2>
        </div>
        <span className="panel-meta">Origen: backend · {formatUsagePeriod(usage)}</span>
      </div>
      {loading ? <div className="dashboard-feedback" role="status">Cargando consumo de IA…</div> : null}
      {error ? <div className="assistant-error" role="alert">{error}</div> : null}
      {!loading && !error && usage ? (
        <>
          <UsageSummary summary={usage.own} label="Tu consumo" />
          {isResponsible && usage.global ? (
            <>
              <div className="usage-global-heading">
                <div>
                  <p className="eyebrow">Vista responsable</p>
                  <h3>Consumo total</h3>
                </div>
              </div>
              <UsageSummary summary={usage.global} label="Todas las cuentas" />
              <UsageByUserBars rows={usage.byUser ?? []} />
            </>
          ) : null}
        </>
      ) : null}
      {!loading && !error && !usage ? <div className="dashboard-feedback">No hay datos de consumo disponibles.</div> : null}
    </section>
  )
}

function UsageSummary({ summary, label }: { summary: LlmUsageSummary; label: string }) {
  return (
    <div className="usage-summary">
      <div className="usage-summary-heading"><strong>{label}</strong><span>Uso observado del proveedor</span></div>
      <div className="usage-metric-grid">
        <UsageMetric label="Llamadas" value={formatInteger(summary.calls)} />
        <UsageMetric label="Tokens totales" value={formatNullableInteger(summary.totalTokens)} />
        <UsageMetric label="Entrada / salida" value={`${formatNullableInteger(summary.inputTokens)} / ${formatNullableInteger(summary.outputTokens)}`} />
        <UsageMetric label="Latencia media" value={formatNullableLatency(summary.averageLatencyMs)} />
        <UsageMetric label="Errores" value={formatInteger(summary.errors)} />
        <UsageMetric label="Coste estimado" value={formatCost(summary.estimatedCost)} />
      </div>
    </div>
  )
}

function UsageMetric({ label, value }: { label: string; value: string }) {
  return <div className="usage-metric"><span>{label}</span><strong>{value}</strong></div>
}

function UsageByUserBars({ rows }: { rows: NonNullable<LlmUsageDashboard['byUser']> }) {
  const maxCalls = Math.max(0, ...rows.map((row) => row.calls))
  const maxTokens = Math.max(0, ...rows.map((row) => row.totalTokens ?? 0))

  return (
    <div className="usage-users">
      <div className="usage-summary-heading"><strong>Consumo por usuario</strong><span>Comparativa del periodo · sin prompts ni respuestas</span></div>
      {rows.length ? (
        <div className="usage-user-list">
          {rows.map((row) => (
            <article className="usage-user-row" key={row.employeeId}>
              <div className="usage-user-identity"><strong>{row.email}</strong><span>{row.employeeId} · {row.role}</span></div>
              <UsageBar label="Llamadas" value={row.calls} max={maxCalls} tone="calls" />
              <UsageBar label="Tokens" value={row.totalTokens} max={maxTokens} tone="tokens" />
              <div className="usage-user-secondary"><span>Errores <strong>{formatInteger(row.errors)}</strong></span><span>Coste <strong>{formatCost(row.estimatedCost)}</strong></span></div>
            </article>
          ))}
        </div>
      ) : <div className="dashboard-feedback">No hay usuarios registrados.</div>}
    </div>
  )
}

function UsageBar({ label, value, max, tone }: { label: string; value: number | null; max: number; tone: 'calls' | 'tokens' }) {
  const width = value === null || max === 0 ? 0 : (value / max) * 100
  const formattedValue = value === null ? 'No disponible' : formatInteger(value)
  return (
    <div className="usage-user-bar">
      <span>{label}</span>
      <div className="usage-bar-track" role="img" aria-label={`${label}: ${formattedValue}`}>
        <div className={`usage-bar-fill usage-bar-${tone}`} style={{ width: `${width}%` }} />
      </div>
      <strong>{formattedValue}</strong>
    </div>
  )
}

function formatInteger(value: number): string {
  return new Intl.NumberFormat('es-ES').format(value)
}

function formatNullableInteger(value: number | null): string {
  return value === null ? 'No disponible' : formatInteger(value)
}

function formatNullableLatency(value: number | null): string {
  return value === null ? 'No disponible' : `${new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 }).format(value)} ms`
}

function formatCost(value: number | null): string {
  return value === null ? 'No disponible' : new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'USD' }).format(value)
}

function formatUsagePeriod(usage: LlmUsageDashboard | null): string {
  if (!usage?.periodStart && !usage?.periodEnd) return 'histórico retenido'
  const start = usage.periodStart ? formatShortDate(usage.periodStart) : 'inicio'
  const end = usage.periodEnd ? formatShortDate(usage.periodEnd) : 'actualidad'
  return `${start} — ${end}`
}

function formatShortDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'fecha no disponible' : new Intl.DateTimeFormat('es-ES', { dateStyle: 'short' }).format(date)
}
