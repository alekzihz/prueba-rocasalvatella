import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageFrame } from '../components/layout/PageFrame'
import { listAllDocuments, type DocumentRecord } from '../services/documents-api'
import { useAuthStore } from '../stores/auth-store'

export function PolicyPage() {
  const accessToken = useAuthStore((state) => state.accessToken)
  const [documents, setDocuments] = useState<DocumentRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!accessToken) {
      setLoading(false)
      setError('La sesión ha caducado. Inicia sesión de nuevo.')
      return
    }
    let cancelled = false
    setLoading(true)
    void listAllDocuments(accessToken)
      .then((result) => {
        if (!cancelled) {
          setDocuments(result.filter((document) => document.type === 'politica'))
          setError(null)
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : 'No se pudieron consultar las políticas de compras.')
      })
      .finally(() => { if (!cancelled) setLoading(false) })

    return () => { cancelled = true }
  }, [accessToken])

  return (
    <PageFrame
      actions={<Link className="button button-secondary" to="/intelligence/consultar">Preguntar al asistente</Link>}
      description="Documentos de política disponibles en el catálogo documental."
      eyebrow="Cumplimiento"
      title="Política de compras"
    >
      <section aria-labelledby="policy-documents-title" className="panel-card table-card">
        <div className="panel-heading">
          <div><h2 id="policy-documents-title">Documentos de política</h2><span className="panel-meta">Catálogo conectado</span></div>
          <span className="panel-meta">{loading ? 'Cargando…' : `${documents.length} documentos`}</span>
        </div>
        {error ? <div className="feedback feedback-service" role="alert"><p>{error}</p></div> : null}
        {!loading && !error && documents.length === 0 ? <p className="empty-state">No hay documentos de política disponibles.</p> : null}
        {documents.length > 0 ? (
          <div className="table-scroll">
            <table>
              <thead><tr><th>Documento</th><th>Estado</th><th>Acceso</th></tr></thead>
              <tbody>{documents.map((document) => (
                <tr key={document.id}>
                  <td><Link className="document-name-link" state={{ document }} to={`/documentos/${document.id}`}>{document.name}</Link></td>
                  <td><span className={`status-badge ${document.status === 'indexado' ? 'status-indexado' : 'status-pendiente'}`}>{document.status === 'indexado' ? 'Indexado' : 'Pendiente'}</span></td>
                  <td>{document.status === 'indexado' ? 'Consultar documento' : 'Documento pendiente de indexación'}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : null}
      </section>
    </PageFrame>
  )
}
