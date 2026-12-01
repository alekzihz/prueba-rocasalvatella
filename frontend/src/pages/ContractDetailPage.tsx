import { Link, useParams } from 'react-router-dom'
import { demoContracts } from '../demo/fixtures'
import { DemoNotice, PageFrame } from '../components/layout/PageFrame'

export function ContractDetailPage() {
  const { contractId } = useParams()
  const contract = demoContracts.find((item) => item.id === contractId) ?? demoContracts[0]
  return (
    <PageFrame actions={<Link className="button button-ghost" to="/contratos">Volver</Link>} description={`Archivo PDF demo · Acceso de demostración · ${contract.validity}`} eyebrow={`Contratos / ${contract.id}`} title={contract.provider}>
      <DemoNotice>Vista de demostración · La extracción no está confirmada por el sistema</DemoNotice>
      <div className="detail-grid">
        <section className="document-preview panel-card"><div className="panel-heading"><div><p className="eyebrow">Documento</p><h2>Vista previa del PDF</h2></div><span className="panel-meta">Pág. 1 / 14</span></div><div className="document-sheet"><p className="document-kicker">CONTRATO DE SERVICIOS LOGÍSTICOS</p><h3>REF. TIN-2026</h3><p>Contrato de demostración para revisión visual del detalle documental.</p><p>Los datos mostrados no proceden de una consulta al sistema.</p></div></section>
        <section className="panel-card"><div className="panel-heading"><div><p className="eyebrow">Extracción demo</p><h2>Datos extraídos</h2></div><span className="panel-meta">8 campos</span></div><dl className="detail-fields"><div><dt>Proveedor</dt><dd>{contract.provider}</dd></div><div><dt>CIF</dt><dd className="mono">{contract.cif}</dd></div><div><dt>Objeto</dt><dd>{contract.object}</dd></div><div><dt>Importe anual</dt><dd className="mono">{contract.annualAmount}</dd></div><div><dt>Vigencia</dt><dd className="mono">{contract.validity}</dd></div><div><dt>Estado</dt><dd>{contract.extraction}</dd></div></dl></section>
      </div>
    </PageFrame>
  )
}
