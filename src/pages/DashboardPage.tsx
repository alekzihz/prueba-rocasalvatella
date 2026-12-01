import { Link } from 'react-router-dom'
import { demoPurchaseRequests } from '../demo/fixtures'
import { DemoNotice, PageFrame } from '../components/layout/PageFrame'

const kpis = [
  { label: 'Contratos cargados', value: '128', detail: '96 % con extracción demo' },
  { label: 'Solicitudes de compra', value: '46', detail: 'Q4 2026 · datos demo' },
  { label: 'Solicitudes pendientes', value: '11', detail: '4 requieren acción visual' },
  { label: 'Solicitudes aprobadas', value: '31', detail: '67,4 % del total demo' },
]

export function DashboardPage() {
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
      <div className="quick-actions">
        <Link className="quick-action" to="/contratos/nuevo"><strong>Subir contrato</strong><span>Ingesta PDF y extracción demo</span></Link>
        <Link className="quick-action" to="/intelligence/consultar"><strong>Consultar asistente</strong><span>Brezo Intelligence</span></Link>
        <Link className="quick-action" to="/solicitudes"><strong>Crear solicitud</strong><span>Alta guiada en modo demo</span></Link>
      </div>
      <div className="dashboard-grid">
        <section className="panel-card" aria-labelledby="status-chart-title">
          <div className="panel-heading"><div><p className="eyebrow">Analítica demo</p><h2 id="status-chart-title">Solicitudes por estado</h2></div><span className="panel-meta">46 expedientes</span></div>
          <div className="bar-chart" aria-label="Gráfico de solicitudes por estado demo" role="img">
            <div className="bar-row"><span>Pendientes</span><div><i style={{ width: '52%' }} /></div><strong>11</strong></div>
            <div className="bar-row"><span>Aprobadas</span><div><i className="bar-success" style={{ width: '76%' }} /></div><strong>31</strong></div>
            <div className="bar-row"><span>Rechazadas</span><div><i className="bar-error" style={{ width: '18%' }} /></div><strong>4</strong></div>
          </div>
        </section>
        <section className="panel-card" aria-labelledby="expiry-title">
          <div className="panel-heading"><div><p className="eyebrow">Calendario demo</p><h2 id="expiry-title">Próximos vencimientos</h2></div><span className="panel-meta">6 meses</span></div>
          <div className="expiry-list"><div><span>Dic 2026</span><strong>4 contratos</strong></div><div><span>Ene 2027</span><strong>7 contratos</strong></div><div><span>Feb 2027</span><strong>3 contratos</strong></div></div>
        </section>
      </div>
      <section className="panel-card recent-panel" aria-labelledby="recent-title">
        <div className="panel-heading"><div><p className="eyebrow">Actividad demo</p><h2 id="recent-title">Solicitudes recientes</h2></div><Link className="text-link" to="/solicitudes">Ver todas</Link></div>
        <div className="compact-list">{demoPurchaseRequests.slice(0, 3).map((request) => <div className="compact-list-row" key={request.id}><span className="mono">{request.id}</span><strong>{request.provider}</strong><span>{request.status}</span></div>)}</div>
      </section>
    </PageFrame>
  )
}
