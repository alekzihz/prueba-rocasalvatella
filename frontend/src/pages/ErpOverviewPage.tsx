import { useEffect, useState } from 'react'
import { PageFrame } from '../components/layout/PageFrame'
import { listErpCostCenters, listErpSuppliers, type ErpCostCenter, type ErpSupplier } from '../services/erp-catalog-api'
import { listPurchaseRequests, type PurchaseRequest, type PurchaseRequestState } from '../services/requests-api'
import { useAuthStore } from '../stores/auth-store'

type FiltroEstado = PurchaseRequestState | 'todas'
const estados: Array<{ value: FiltroEstado; label: string }> = [
  { value: 'todas', label: 'Todos los estados' }, { value: 'registrada', label: 'Registrada' },
  { value: 'pendiente_aprobacion', label: 'Pendiente de aprobación' }, { value: 'aprobada', label: 'Aprobada' },
  { value: 'rechazada', label: 'Rechazada' },
]

export function ErpOverviewPage() {
  const token = useAuthStore((state) => state.accessToken)
  const [filter, setFilter] = useState<FiltroEstado>('todas')
  const [requests, setRequests] = useState<PurchaseRequest[]>([])
  const [suppliers, setSuppliers] = useState<ErpSupplier[]>([])
  const [centers, setCenters] = useState<ErpCostCenter[]>([])
  const [requestsLoading, setRequestsLoading] = useState(true)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [retryKey, setRetryKey] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    if (!token) return
    setCatalogLoading(true)
    void Promise.all([listErpSuppliers(token), listErpCostCenters(token)]).then(([supplierData, centerData]) => {
      if (!active) return
      setSuppliers(supplierData)
      setCenters(centerData)
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los catálogos del ERP.')
    }).finally(() => { if (active) setCatalogLoading(false) })
    return () => { active = false }
  }, [retryKey, token])

  useEffect(() => {
    let active = true
    if (!token) return
    setRequestsLoading(true)
    void listPurchaseRequests(token, filter === 'todas' ? undefined : filter).then((data) => {
      if (active) { setRequests(data); setError(null) }
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : 'No se pudieron cargar las solicitudes del ERP.')
    }).finally(() => { if (active) setRequestsLoading(false) })
    return () => { active = false }
  }, [filter, retryKey, token])

  return <PageFrame description="Consulta de solo lectura conectada al ERP mediante el backend." eyebrow="Administración · ERP" title="Datos del ERP">
    {error ? <div className="feedback feedback-service" role="alert"><p>{error}</p><button className="button button-ghost button-small" onClick={() => setRetryKey((current) => current + 1)} type="button">Volver a cargar</button></div> : null}
    <section className="panel-card table-card">
      <div className="panel-heading"><div><p className="eyebrow">Solicitudes</p><h2>Expedientes ERP</h2></div><label htmlFor="erp-request-state">Estado <select id="erp-request-state" onChange={(event) => setFilter(event.target.value as FiltroEstado)} value={filter}>{estados.map((estado) => <option key={estado.value} value={estado.value}>{estado.label}</option>)}</select></label></div>
      {requestsLoading ? <p className="empty-state" role="status">Consultando ERP…</p> : requests.length ? <div className="table-scroll"><table><thead><tr><th>ID</th><th>Proveedor</th><th>Descripción</th><th>Solicitante</th><th>Centro coste</th><th>Importe</th><th>Estado</th></tr></thead><tbody>{requests.map((item) => <tr key={item.id}><td className="mono">{item.id}</td><td className="mono">{item.supplierId}</td><td>{item.description}</td><td className="mono">{item.applicantId}</td><td className="mono">{item.costCenterId}</td><td className="mono">{item.amount.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}</td><td>{labelEstado(item.state)}</td></tr>)}</tbody></table></div> : <p className="empty-state">No hay solicitudes para este estado.</p>}
    </section>
    <div className="dashboard-grid">
      <section className="panel-card table-card"><div className="panel-heading"><div><p className="eyebrow">Maestro ERP · BL</p><h2>Proveedores ({catalogLoading ? '…' : suppliers.length})</h2></div></div>{catalogLoading ? <p className="empty-state">Cargando proveedores…</p> : <div className="table-scroll"><table><thead><tr><th>ID</th><th>Proveedor</th><th>CIF</th><th>Homologado</th></tr></thead><tbody>{suppliers.map((item) => <tr key={item.id}><td className="mono">{item.id}</td><td>{item.nombre}</td><td className="mono">{item.cif ?? '—'}</td><td>{item.homologado ? 'Sí' : 'No'}</td></tr>)}</tbody></table></div>}</section>
      <section className="panel-card table-card"><div className="panel-heading"><div><p className="eyebrow">Maestro ERP · BL</p><h2>Centros de coste ({catalogLoading ? '…' : centers.length})</h2></div></div>{catalogLoading ? <p className="empty-state">Cargando centros de coste…</p> : <div className="table-scroll"><table><thead><tr><th>ID</th><th>Centro de coste</th><th>Sociedad</th></tr></thead><tbody>{centers.map((item) => <tr key={item.id}><td className="mono">{item.id}</td><td>{item.nombre}</td><td className="mono">{item.sociedad_id}</td></tr>)}</tbody></table></div>}</section>
    </div>
  </PageFrame>
}

function labelEstado(state: PurchaseRequestState): string { return estados.find((item) => item.value === state)?.label ?? state }
