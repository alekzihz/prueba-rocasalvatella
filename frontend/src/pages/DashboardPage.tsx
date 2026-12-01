import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ContractExpiryChart, RequestStatusChart } from '../components/charts/DashboardCharts'
import { demoPurchaseRequests } from '../demo/fixtures'
import { DemoNotice, PageFrame } from '../components/layout/PageFrame'
import { getLlmUsage, LlmUsageApiError, type LlmUsageDashboard, type LlmUsageSummary } from '../services/llm-usage-api'
import { useAuthStore } from '../stores/auth-store'

const kpis = [
  { label: 'Contratos cargados', value: '128', detail: '96 % con extracción demo' },
  { label: 'Solicitudes de compra', value: '46', detail: 'Q4 2026 · datos demo' },
  { label: 'Solicitudes pendientes', value: '11', detail: '4 requieren acción visual' },
  { label: 'Solicitudes aprobadas', value: '31', detail: '67,4 % del total demo' },
]

export function DashboardPage() {
  const accessToken = useAuthStore((state) => state.accessToken)
  const user = useAuthStore((state) => state.user)
  const [usage, setUsage] = useState<LlmUsageDashboard | null>(null)
  const [usageLoading, setUsageLoading] = useState(false)
  const [usageError, setUsageError] = useState<string | null>(null)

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

  return (
    <PageFrame
      description="Resumen operativo de contratos, compras y actividad reciente."
      eyebrow="Workspace"
      title="Control operativo"
      actions={<DemoNotice>Datos de demostración</DemoNotice>}
    >
      <div className="kpi-grid">
        {kpis.map((kpi) => <article className="kpi-card" key={kpi.label}><span>{kpi.label}</span><strong>{kpi.value}</strong><small>{kpi.detail}</small></article>)}
      </div>
      <LlmUsagePanel loading={usageLoading} error={usageError} usage={usage} isResponsible={user?.role === 'responsable'} />
      <div className="quick-actions">
        <Link className="quick-action" to="/contratos/nuevo"><strong>Subir contrato</strong><span>Ingesta PDF y extracción demo</span></Link>
        <Link className="quick-action" to="/intelligence/consultar"><strong>Consultar asistente</strong><span>Brezo Intelligence</span></Link>
        <Link className="quick-action" to="/solicitudes"><strong>Crear solicitud</strong><span>Alta guiada en modo demo</span></Link>
      </div>
      <div className="dashboard-grid">
        <section className="panel-card" aria-labelledby="status-chart-title">
          <div className="panel-heading"><div><p className="eyebrow">Analítica demo</p><h2 id="status-chart-title">Solicitudes por estado</h2></div><span className="panel-meta">46 expedientes</span></div>
          <RequestStatusChart />
        </section>
        <section className="panel-card" aria-labelledby="expiry-title">
          <div className="panel-heading"><div><p className="eyebrow">Calendario demo</p><h2 id="expiry-title">Próximos vencimientos</h2></div><span className="panel-meta">6 meses</span></div>
          <ContractExpiryChart />
        </section>
      </div>
      <section className="panel-card recent-panel" aria-labelledby="recent-title">
        <div className="panel-heading"><div><p className="eyebrow">Actividad demo</p><h2 id="recent-title">Solicitudes recientes</h2></div><Link className="text-link" to="/solicitudes">Ver todas</Link></div>
        <div className="compact-list">{demoPurchaseRequests.slice(0, 3).map((request) => <div className="compact-list-row" key={request.id}><span className="mono">{request.id}</span><strong>{request.provider}</strong><span>{request.status}</span></div>)}</div>
      </section>
    </PageFrame>
  )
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
              <UsageByUserTable rows={usage.byUser ?? []} />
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

function UsageByUserTable({ rows }: { rows: NonNullable<LlmUsageDashboard['byUser']> }) {
  return (
    <div className="usage-users">
      <div className="usage-summary-heading"><strong>Desglose por usuario</strong><span>Sin prompts ni respuestas</span></div>
      {rows.length ? (
        <div className="table-scroll">
          <table>
            <thead><tr><th>Usuario</th><th>Rol</th><th>Llamadas</th><th>Tokens</th><th>Errores</th><th>Coste</th></tr></thead>
            <tbody>{rows.map((row) => (
              <tr key={row.employeeId}>
                <td><strong>{row.email}</strong><small className="table-subtle">{row.employeeId}</small></td>
                <td>{row.role}</td>
                <td>{formatInteger(row.calls)}</td>
                <td>{formatNullableInteger(row.totalTokens)}</td>
                <td>{formatInteger(row.errors)}</td>
                <td>{formatCost(row.estimatedCost)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <div className="dashboard-feedback">No hay usuarios registrados.</div>}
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
