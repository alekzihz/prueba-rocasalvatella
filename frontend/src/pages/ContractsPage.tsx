import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { deleteDocument, listAllDocuments, type DocumentRecord } from '../services/documents-api'
import { useAuthStore } from '../stores/auth-store'
import { DemoNotice, PageFrame } from '../components/layout/PageFrame'
import { ConfirmDialog } from '../components/ConfirmDialog'

export function ContractsPage() {
  const accessToken = useAuthStore((state) => state.accessToken)
  const user = useAuthStore((state) => state.user)
  const [documents, setDocuments] = useState<DocumentRecord[]>([])
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(true)
  const [documentsError, setDocumentsError] = useState<string | null>(null)
  const [deletingDocumentId, setDeletingDocumentId] = useState<number | null>(null)
  const [documentToDelete, setDocumentToDelete] = useState<DocumentRecord | null>(null)
  const canDeleteDocuments = user?.role === 'responsable' && Boolean(accessToken)
  const recentDocuments = documents.slice(0, 4)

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

  function requestDeleteDocument(document: DocumentRecord) {
    if (!accessToken || !canDeleteDocuments || deletingDocumentId !== null) return
    setDocumentToDelete(document)
  }

  async function handleDeleteDocument() {
    if (!accessToken || !canDeleteDocuments || !documentToDelete || deletingDocumentId !== null) return
    const document = documentToDelete
    setDeletingDocumentId(document.id)
    setDocumentsError(null)
    try {
      await deleteDocument(accessToken, document.id)
      setDocuments((current) => current.filter((item) => item.id !== document.id))
      setDocumentToDelete(null)
    } catch (error: unknown) {
      setDocumentsError(error instanceof Error ? error.message : 'No se pudo eliminar el documento.')
    } finally {
      setDeletingDocumentId(null)
    }
  }

  return (
    <PageFrame actions={canDeleteDocuments ? <Link className="button button-primary" to="/contratos/nuevo">Subir documento</Link> : null} description="Consulta y revisa contratos y políticas disponibles en el workspace." eyebrow="Documentos" title="Gestión documental">
      <DemoNotice />
      <div className="demo-notice document-status-note" role="note">Contratos y políticas comparten este ciclo documental. La categoría determina los permisos y el uso del documento. <strong>Indexado</strong> indica que terminó la indexación; mientras tanto aparece como <strong>Pendiente</strong>.</div>
      <section className="panel-card table-card" aria-labelledby="documents-table-title">
        <div className="panel-heading">
          <div><h2 id="documents-table-title">Todos los documentos</h2><span className="panel-meta">Catálogo documental</span></div>
          <span className="panel-meta">{isLoadingDocuments ? 'Cargando…' : `${documents.length} documentos`}</span>
        </div>
        {documentsError ? <div className="feedback feedback-service" role="alert"><p>{documentsError}</p></div> : null}
        {!isLoadingDocuments && !documentsError && documents.length === 0 ? <div className="empty-state">No hay documentos disponibles para esta cuenta.</div> : null}
        {documents.length > 0 ? (
          <div className="table-scroll"><table><thead><tr><th>Nombre</th><th>Tipo</th><th>Estado</th><th>Acción</th></tr></thead><tbody>{documents.map((document) => <tr key={document.id}><td><Link className="document-name-link" state={{ document }} to={`/documentos/${document.id}`}>{document.name}</Link></td><td>{getDocumentTypeLabel(document.type)}</td><td><span className={`status-badge ${getDocumentStatusClass(document.status)}`}>{getDocumentStatusLabel(document.status)}</span></td><td className="document-actions">{canDeleteDocuments ? <button className="button button-danger button-small" disabled={deletingDocumentId !== null} onClick={() => requestDeleteDocument(document)} type="button">Eliminar</button> : null}</td></tr>)}</tbody></table></div>
        ) : null}
      </section>
      <section className="panel-card table-card contracts-recent-card" aria-labelledby="contracts-table-title">
        <div className="panel-heading"><div><h2 id="contracts-table-title">Documentos recientes</h2><span className="panel-meta">{recentDocuments.length} documentos cargados</span></div></div>
        {recentDocuments.length === 0 ? <div className="empty-state">Todavía no hay documentos cargados.</div> : <div className="table-scroll"><table><thead><tr><th>Nombre</th><th>Categoría</th><th>Estado</th></tr></thead><tbody>{recentDocuments.map((document) => <tr key={document.id}><td><Link className="document-name-link" state={{ document }} to={`/documentos/${document.id}`}>{document.name}</Link></td><td>{getDocumentTypeLabel(document.type)}</td><td><span className={`status-badge ${getDocumentStatusClass(document.status)}`}>{getDocumentStatusLabel(document.status)}</span></td></tr>)}</tbody></table></div>}
      </section>
      <ConfirmDialog
        busy={deletingDocumentId !== null}
        description={documentToDelete ? `¿Eliminar «${documentToDelete.name}»? Esta acción no se puede deshacer.` : ''}
        onCancel={() => { if (deletingDocumentId === null) setDocumentToDelete(null) }}
        onConfirm={() => void handleDeleteDocument()}
        open={documentToDelete !== null}
        title="Eliminar documento"
        confirmLabel="Sí, eliminar"
      />
    </PageFrame>
  )
}

function getDocumentTypeLabel(type: DocumentRecord['type']): string {
  return type === 'contrato' ? 'Contrato' : 'Política de compras'
}

function getDocumentStatusLabel(status: DocumentRecord['status']): string {
  return status === 'indexado' ? 'Indexado' : 'Pendiente'
}

function getDocumentStatusClass(status: DocumentRecord['status']): string {
  return status === 'indexado' ? 'status-indexado' : 'status-pendiente'
}
