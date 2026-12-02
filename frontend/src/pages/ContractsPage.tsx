import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { deleteDocument, getDocumentExtraction, listAllDocuments, type DocumentRecord } from '../services/documents-api'
import { listContractSummaries, type ContractSummary } from '../services/dashboard-api'
import { useAuthStore } from '../stores/auth-store'
import { PageFrame } from '../components/layout/PageFrame'
import { ConfirmDialog } from '../components/ConfirmDialog'

export function ContractsPage() {
  const accessToken = useAuthStore((state) => state.accessToken)
  const user = useAuthStore((state) => state.user)
  const [documents, setDocuments] = useState<DocumentRecord[]>([])
  const [extractedContracts, setExtractedContracts] = useState<ContractSummary[]>([])
  const [cifByDocumentId, setCifByDocumentId] = useState<Map<number, string>>(new Map())
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(true)
  const [documentsError, setDocumentsError] = useState<string | null>(null)
  const [extractionError, setExtractionError] = useState<string | null>(null)
  const [deletingDocumentId, setDeletingDocumentId] = useState<number | null>(null)
  const [documentToDelete, setDocumentToDelete] = useState<DocumentRecord | null>(null)
  const canDeleteDocuments = user?.role === 'responsable' && Boolean(accessToken)
  const canViewDocumentStatus = user?.role === 'responsable'
  const recentDocuments = documents.slice(0, 4)

  useEffect(() => {
    if (!accessToken) return
    let cancelled = false

    setIsLoadingDocuments(true)
    setDocumentsError(null)
    setExtractionError(null)
    void Promise.allSettled([listAllDocuments(accessToken), listContractSummaries(accessToken)])
      .then(([documentsResult, contractsResult]) => {
        if (cancelled) return

        if (documentsResult.status === 'fulfilled') {
          const contractDocuments = documentsResult.value.filter((document) => document.type === 'contrato')
          setDocuments(contractDocuments)
          void Promise.allSettled(contractDocuments.map(async (document) => [
            document.id,
            (await getDocumentExtraction(accessToken, document.id)).cif,
          ] as const)).then((extractions) => {
            if (cancelled) return
            const cifs = new Map<number, string>()
            extractions.forEach((result) => {
              if (result.status === 'fulfilled' && typeof result.value[1] === 'string' && result.value[1].trim() !== '') {
                cifs.set(result.value[0], result.value[1])
              }
            })
            setCifByDocumentId(cifs)
          })
        } else {
          setDocumentsError(documentsResult.reason instanceof Error
            ? documentsResult.reason.message
            : 'No se pudo cargar el catálogo documental.')
        }

        if (contractsResult.status === 'fulfilled') {
          setExtractedContracts(contractsResult.value)
        } else {
          setExtractedContracts([])
          setExtractionError('No se pudieron consultar las extracciones; se muestran los nombres originales de los documentos.')
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingDocuments(false)
      })

    return () => {
      cancelled = true
    }
  }, [accessToken])

  const extractedNameByDocumentId = new Map(extractedContracts.map((contract) => [contract.id, contract.name]))

  function getDisplayName(document: DocumentRecord): string {
    return extractedNameByDocumentId.get(document.id) ?? document.name
  }

  function getDisplayCif(document: DocumentRecord): string {
    return cifByDocumentId.get(document.id) ?? '—'
  }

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
      <div className="demo-notice document-status-note" role="note">Contratos y políticas comparten este ciclo documental. La categoría determina los permisos y el uso del documento. <strong>Indexado</strong> indica que terminó la indexación; mientras tanto aparece como <strong>Pendiente</strong>.</div>
      <section className="panel-card table-card" aria-labelledby="documents-table-title">
        <div className="panel-heading">
          <div><h2 id="documents-table-title">Todos los documentos</h2><span className="panel-meta">Catálogo documental</span></div>
          <span className="panel-meta">{isLoadingDocuments ? 'Cargando…' : `${documents.length} documentos`}</span>
        </div>
        {documentsError ? <div className="feedback feedback-service" role="alert"><p>{documentsError}</p></div> : null}
        {extractionError ? <div className="feedback feedback-info" role="status"><p>{extractionError}</p></div> : null}
        {!isLoadingDocuments && !documentsError && documents.length === 0 ? <div className="empty-state">No hay documentos disponibles para esta cuenta.</div> : null}
        {documents.length > 0 ? (
          <div className="table-scroll"><table><thead><tr><th>Nombre</th><th>cif</th><th>Tipo</th>{canViewDocumentStatus ? <th>Estado</th> : null}{canDeleteDocuments ? <th>Acción</th> : null}</tr></thead><tbody>{documents.map((document) => <tr key={document.id}><td><Link className="document-name-link" state={{ document }} to={`/documentos/${document.id}`}>{getDisplayName(document)}</Link></td><td className="mono">{getDisplayCif(document)}</td><td>{getDocumentTypeLabel(document.type)}</td>{canViewDocumentStatus ? <td><span className={`status-badge ${getDocumentStatusClass(document.status)}`}>{getDocumentStatusLabel(document.status)}</span></td> : null}{canDeleteDocuments ? <td className="document-actions"><button className="button button-danger button-small" disabled={deletingDocumentId !== null} onClick={() => requestDeleteDocument(document)} type="button">Eliminar</button></td> : null}</tr>)}</tbody></table></div>
        ) : null}
      </section>
      <section className="panel-card table-card contracts-recent-card" aria-labelledby="contracts-table-title">
        <div className="panel-heading"><div><h2 id="contracts-table-title">Documentos recientes</h2><span className="panel-meta">{recentDocuments.length} documentos cargados</span></div></div>
        {recentDocuments.length === 0 ? <div className="empty-state">Todavía no hay documentos cargados.</div> : <div className="table-scroll"><table><thead><tr><th>Nombre</th><th>cif</th><th>Categoría</th>{canViewDocumentStatus ? <th>Estado</th> : null}</tr></thead><tbody>{recentDocuments.map((document) => <tr key={document.id}><td><Link className="document-name-link" state={{ document }} to={`/documentos/${document.id}`}>{getDisplayName(document)}</Link></td><td className="mono">{getDisplayCif(document)}</td><td>{getDocumentTypeLabel(document.type)}</td>{canViewDocumentStatus ? <td><span className={`status-badge ${getDocumentStatusClass(document.status)}`}>{getDocumentStatusLabel(document.status)}</span></td> : null}</tr>)}</tbody></table></div>}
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
