import { Link } from 'react-router-dom'
import { demoContracts } from '../demo/fixtures'
import { DemoNotice, PageFrame } from '../components/layout/PageFrame'

export function ContractsPage() {
  return (
    <PageFrame actions={<Link className="button button-primary" to="/contratos/nuevo">Subir contrato</Link>} description="Consulta y revisa los contratos disponibles en el workspace." eyebrow="Contratos" title="Gestión de contratos">
      <DemoNotice />
      <section className="panel-card table-card" aria-labelledby="contracts-table-title">
        <div className="panel-heading"><div><h2 id="contracts-table-title">Contratos recientes</h2><span className="panel-meta">4 de 128 contratos demo</span></div><input aria-label="Buscar contratos" className="table-search" placeholder="Buscar proveedor o código" /></div>
        <div className="table-scroll"><table><thead><tr><th>Código</th><th>Proveedor</th><th>Vigencia</th><th>Extracción</th><th /></tr></thead><tbody>{demoContracts.map((contract) => <tr key={contract.id}><td className="mono">{contract.id}</td><td><strong>{contract.provider}</strong><small>{contract.cif}</small></td><td className="mono">{contract.validity}</td><td><span className={`status-badge status-${contract.extraction.toLowerCase().replace(' ', '-')}`}>{contract.extraction}</span></td><td><Link className="text-link" to={`/contratos/${contract.id}`}>Abrir ficha</Link></td></tr>)}</tbody></table></div>
      </section>
    </PageFrame>
  )
}
