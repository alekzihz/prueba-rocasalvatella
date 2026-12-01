import { Link } from 'react-router-dom'
import { demoPurchaseRequests } from '../demo/fixtures'
import { DemoNotice, PageFrame } from '../components/layout/PageFrame'

export function RequestsPage() {
  return <PageFrame actions={<Link className="button button-primary" to="/intelligence/gestionar">Nueva solicitud vía IA</Link>} description="Consulta los expedientes de compra y sus etapas de aprobación." eyebrow="Compras" title="Solicitudes de compra"><DemoNotice /><section className="panel-card table-card"><div className="filter-tabs"><button className="filter-tab filter-tab-active" type="button">Todas (4)</button><button className="filter-tab" type="button">Pendientes</button><button className="filter-tab" type="button">Aprobadas</button><button className="filter-tab" type="button">Rechazadas</button></div><div className="table-scroll"><table><thead><tr><th>ID ERP</th><th>Proveedor</th><th>Importe</th><th>Estado</th><th>Aprobaciones</th></tr></thead><tbody>{demoPurchaseRequests.map((request) => <tr key={request.id}><td className="mono">{request.id}</td><td><strong>{request.provider}</strong><small>{request.description}</small></td><td className="mono">{request.amount}</td><td><span className="status-badge">{request.status}</span></td><td>{request.approvals}</td></tr>)}</tbody></table></div></section></PageFrame>
}
