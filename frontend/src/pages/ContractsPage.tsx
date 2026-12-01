import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listAllDocuments, type DocumentRecord } from '../services/documents-api'
import { useAuthStore } from '../stores/auth-store'
import { demoContracts } from '../demo/fixtures'
import { DemoNotice, PageFrame } from '../components/layout/PageFrame'

export function ContractsPage() {
  const accessToken = useAuthStore((state) => state.accessToken)
  const [documents, setDocuments] = useState<DocumentRecord[]>([])
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(true)
  const [documentsError, setDocumentsError] = useState<string | null>(null)

  useEffect(() => {
    if (!accessToken) return
    let cancelled = false

    setIsLoadingDocuments(true)
    listAllDocuments(accessToken)
      .then((result) => {
        if (!cancelled) {
          setDocuments(result)
          setDocumentsError(null)
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setDocumentsError(error instanceof Error ? error.message : 'No se pudo cargar el catálogo documental.')
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingDocuments(false)
      })

    return () => {
      cancelled = true
    }
  }, [accessToken])

  return (
    <PageFrame actions={<Link className="button button-primary" to="/contratos/nuevo">Subir documento</Link>} description="Consulta y revisa los documentos disponibles en el workspace." eyebrow="Contratos" title="Gestión de contratos">
      <DemoNotice />
      <section className="panel-card table-card" aria-labelledby="documents-table-title">
        <div className="panel-heading">
          <div><h2 id="documents-table-title">Todos los documentos</h2><span className="panel-meta">Catálogo documental</span></div>
          <span className="panel-meta">{isLoadingDocuments ? 'Cargando…' : `${documents.length} documentos`}</span>
        </div>
        {documentsError ? <div className="feedback feedback-backend" role="alert"><p>{documentsError}</p></div> : null}
        {!isLoadingDocuments && !documentsError && documents.length === 0 ? <div className="empty-state">No hay documentos disponibles para esta cuenta.</div> : null}
        {documents.length > 0 ? (
          <div className="table-scroll"><table><thead><tr><th>Nombre</th><th>Tipo</th><th>ID</th><th>Acción</th></tr></thead><tbody>{documents.map((document) => <tr key={document.id}><td><Link className="document-name-link" state={{ document }} to={`/documentos/${document.id}`}>{document.name}</Link></td><td>{getDocumentTypeLabel(document.type)}</td><td className="mono">{document.id}</td><td><Link className="text-link" state={{ document }} to={`/documentos/${document.id}`}>Ver</Link></td></tr>)}</tbody></table></div>
        ) : null}
      </section>
      <section className="panel-card table-card" aria-labelledby="contracts-table-title">
        <div className="panel-heading"><div><h2 id="contracts-table-title">Contratos recientes</h2><span className="panel-meta">4 de 128 contratos demo</span></div><input aria-label="Buscar contratos" className="table-search" placeholder="Buscar proveedor o código" /></div>
        <div className="table-scroll"><table><thead><tr><th>Código</th><th>Nombre</th><th>Vigencia</th><th>Extracción</th><th /></tr></thead><tbody>{demoContracts.map((contract) => <tr key={contract.id}><td className="mono">{contract.id}</td><td><Link className="document-name-link" to={`/contratos/${contract.id}`}>{contract.documentName}</Link><small>{contract.provider}</small></td><td className="mono">{contract.validity}</td><td><span className={`status-badge status-${contract.extraction.toLowerCase().replace(' ', '-')}`}>{contract.extraction}</span></td><td><Link className="text-link" to={`/contratos/${contract.id}`}>Abrir ficha</Link></td></tr>)}</tbody></table></div>
      </section>
    </PageFrame>
  )
}

function getDocumentTypeLabel(type: DocumentRecord['type']): string {
  return type === 'contrato' ? 'Contrato' : 'Política de compras'
}
