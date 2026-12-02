import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import type { PdfCitationTarget } from '../components/documents/PdfViewer'
import { PageFrame } from '../components/layout/PageFrame'
import {
  DocumentsApiError,
  downloadDocument,
  extractDocument,
  getDocument,
  getDocumentExtraction,
  indexDocument,
  type DocumentExtraction,
  type DocumentRecord,
} from '../services/documents-api'
import { useAuthStore } from '../stores/auth-store'

const PdfViewer = lazy(() => import('../components/documents/PdfViewer').then(({ PdfViewer: viewer }) => ({ default: viewer })))

export function DocumentDetailPage() {
  const { documentId, contractId } = useParams()
  const selectedDocumentId = documentId ?? contractId
  const location = useLocation()
  const accessToken = useAuthStore((state) => state.accessToken)
  const user = useAuthStore((state) => state.user)
  const navigationState = location.state as { document?: DocumentRecord; citation?: PdfCitationTarget } | null
  const initialDocument = navigationState?.document
  const citationTarget = navigationState?.citation
  const [document, setDocument] = useState<DocumentRecord | undefined>(initialDocument)
  const [isLoading, setIsLoading] = useState(!initialDocument)
  const [error, setError] = useState<string | null>(null)
  const [extraction, setExtraction] = useState<DocumentExtraction | null>(null)
  const [extractionStatus, setExtractionStatus] = useState<'idle' | 'loading' | 'available' | 'missing' | 'error'>(
    initialDocument?.type === 'contrato' ? 'loading' : 'idle',
  )
  const [action, setAction] = useState<'idle' | 'downloading' | 'indexing' | 'extracting'>('idle')
  const [actionMessage, setActionMessage] = useState<string | null>(null)
  const numericDocumentId = Number(selectedDocumentId)
  const canManage = user?.role === 'responsable' && Boolean(accessToken)
  const canViewDocument = Boolean(accessToken) && user?.role !== 'solicitante'
  const canViewReservedContractFields = user?.role === 'comprador' || user?.role === 'legal' || user?.role === 'responsable'

  useEffect(() => {
    if (!accessToken || !Number.isInteger(numericDocumentId) || numericDocumentId < 1) {
      setIsLoading(false)
      return
    }

    let cancelled = false
    setIsLoading(true)
    setExtraction(null)
    setExtractionStatus('loading')
    void Promise.allSettled([
      getDocument(accessToken, numericDocumentId),
      getDocumentExtraction(accessToken, numericDocumentId),
    ]).then(([documentResult, extractionResult]) => {
      if (cancelled) return

      if (documentResult.status === 'fulfilled') {
        setDocument(documentResult.value)
        setError(null)
        if (documentResult.value.type !== 'contrato') {
          setExtractionStatus('idle')
          setExtraction(null)
        }
      } else {
        setError(documentResult.reason instanceof Error ? documentResult.reason.message : 'No se pudo cargar el documento.')
        setExtractionStatus('idle')
      }

      if (extractionResult.status === 'fulfilled') {
        setExtraction(extractionResult.value)
        setExtractionStatus('available')
      } else if (documentResult.status === 'fulfilled' && documentResult.value.type === 'contrato') {
        if (extractionResult.reason instanceof DocumentsApiError && extractionResult.reason.status === 404) {
          setExtractionStatus('missing')
        } else {
          setExtractionStatus('error')
        }
      }
      setIsLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [accessToken, numericDocumentId])

  async function handleExtract() {
    if (!accessToken || !canManage || !Number.isInteger(numericDocumentId) || numericDocumentId < 1 || action !== 'idle') return
    setAction('extracting')
    setActionMessage(null)
    setExtractionStatus('loading')
    try {
      const result = await extractDocument(accessToken, numericDocumentId)
      setExtraction(result)
      setExtractionStatus('available')
      setActionMessage('Datos contractuales extraídos y guardados como pendientes de revisión.')
    } catch (reason: unknown) {
      setExtractionStatus('error')
      setActionMessage(reason instanceof Error ? reason.message : 'No se pudieron extraer los datos del contrato.')
    } finally {
      setAction('idle')
    }
  }

  async function handleDownload() {
    if (!accessToken || !canViewDocument || !Number.isInteger(numericDocumentId) || numericDocumentId < 1 || action !== 'idle') return
    setAction('downloading')
    setActionMessage(null)
    try {
      const blob = await downloadDocument(accessToken, numericDocumentId)
      const url = URL.createObjectURL(blob)
      const link = window.document.createElement('a')
      link.href = url
      link.download = document?.name ?? `documento-${numericDocumentId}.pdf`
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (reason: unknown) {
      setActionMessage(reason instanceof Error ? reason.message : 'No se pudo descargar el documento.')
    } finally {
      setAction('idle')
    }
  }

  async function handleIndex() {
    if (!accessToken || !canManage || !Number.isInteger(numericDocumentId) || numericDocumentId < 1 || action !== 'idle') return
    setAction('indexing')
    setActionMessage(null)
    try {
      const result = await indexDocument(accessToken, numericDocumentId)
      setActionMessage(`Indexación completada: ${result.status}.`)
    } catch (reason: unknown) {
      setActionMessage(reason instanceof Error ? reason.message : 'No se pudo indexar el documento.')
    } finally {
      setAction('idle')
    }
  }

  return (
    <PageFrame
      actions={(
        <>
          <Link className="button button-ghost" to="/contratos">Volver al catálogo</Link>
          {canViewDocument ? <button className="button button-secondary" disabled={action !== 'idle' || isLoading} onClick={() => void handleDownload()} type="button">{action === 'downloading' ? 'Descargando…' : 'Descargar PDF'}</button> : null}
          {canManage ? <button className="button button-primary" disabled={action !== 'idle' || isLoading} onClick={() => void handleIndex()} type="button">{action === 'indexing' ? 'Indexando…' : 'Indexar documento'}</button> : null}
          {canManage && document?.type === 'contrato' ? <button className="button button-primary" disabled={action !== 'idle' || isLoading} onClick={() => void handleExtract()} type="button">{action === 'extracting' ? 'Extrayendo…' : extractionStatus === 'available' ? 'Actualizar extracción' : 'Extraer datos'}</button> : null}
        </>
      )}
      description={user?.role === 'solicitante' ? 'Datos contractuales extraídos.' : 'Consulta los datos y el documento original.'}
      eyebrow="Gestión documental"
      title={user?.role === 'solicitante' ? 'Datos del contrato' : document?.name ?? `Documento ${selectedDocumentId ?? ''}`}
    >
      {error ? <div className="feedback feedback-service" role="alert"><p>{error}</p></div> : null}
      {actionMessage ? <div className="feedback feedback-success" role="status"><p>{actionMessage}</p></div> : null}
      {canViewDocument && Number.isInteger(numericDocumentId) && numericDocumentId > 0 ? (
        <Suspense fallback={<PdfViewerFallback />}>
          <PdfViewer accessToken={accessToken} citationTarget={citationTarget} documentId={numericDocumentId} documentName={document?.name} />
        </Suspense>
      ) : null}
      {user?.role !== 'solicitante' ? <section className="panel-card document-detail-card">
        <div className="panel-heading"><div><p className="eyebrow">Documento</p><h2>Ficha documental</h2></div><span className="panel-meta">{isLoading ? 'Cargando…' : 'Disponible'}</span></div>
        <dl className="detail-fields">
          <div><dt>ID</dt><dd className="mono">{document?.id ?? selectedDocumentId ?? 'No disponible'}</dd></div>
          <div><dt>Nombre</dt><dd>{document?.name ?? 'No disponible al recargar la vista'}</dd></div>
          <div><dt>Tipo</dt><dd>{document ? getDocumentTypeLabel(document.type) : 'No disponible'}</dd></div>
          <div><dt>Estado</dt><dd>{document ? <span className={`status-badge ${getDocumentStatusClass(document.status)}`}>{getDocumentStatusLabel(document.status)}</span> : 'No disponible'}</dd></div>
        </dl>
        <div className="demo-notice" role="status">Metadatos disponibles. La descarga, indexación y extracción están disponibles para la cuenta responsable.</div>
      </section> : null}
      {document?.type === 'contrato' ? <ContractExtractionPanel extraction={extraction} hideReferences={user?.role === 'solicitante'} canViewReservedFields={canViewReservedContractFields} status={extractionStatus} /> : null}
    </PageFrame>
  )
}

function PdfViewerFallback() {
  return (
    <section aria-live="polite" className="panel-card document-viewer-card">
      <div className="panel-heading">
        <div><p className="eyebrow">Documento original</p><h2>Vista previa del PDF</h2></div>
        <span className="panel-meta">Cargando visor…</span>
      </div>
      <div className="document-viewer-state"><span aria-hidden="true" className="document-viewer-spinner" /><strong>Preparando el visor…</strong><p>Estamos cargando el visor del documento.</p></div>
    </section>
  )
}

function ContractExtractionPanel({
  extraction,
  status,
  hideReferences = false,
  canViewReservedFields = false,
}: {
  extraction: DocumentExtraction | null
  status: 'idle' | 'loading' | 'available' | 'missing' | 'error'
  hideReferences?: boolean
  canViewReservedFields?: boolean
}) {
  return (
    <section aria-labelledby="contract-extraction-title" className="panel-card extraction-card document-extraction-card">
      <div className="panel-heading">
        <div><p className="eyebrow">Ingesta contractual</p><h2 id="contract-extraction-title">Datos extraídos</h2></div>
        <span className="panel-meta">{getExtractionStatusLabel(status)}</span>
      </div>
      {extraction ? (
        <>
          <dl className="extraction-grid">
            <ExtractionField label="Proveedor" value={extraction.provider} />
            <ExtractionField label="CIF" value={extraction.cif} mono />
            <ExtractionField label="Objeto" value={extraction.subject} />
            {canViewReservedFields ? <ExtractionField label="Importe anual sin IVA" value={formatAmount(extraction.annualAmountWithoutVat)} mono /> : null}
            <ExtractionField label="Fecha de inicio" value={extraction.startDate} mono />
            <ExtractionField label="Fecha de fin" value={extraction.endDate} mono />
            <ExtractionField label="Renovación automática" value={formatBoolean(extraction.automaticRenewal)} />
            {canViewReservedFields ? <ExtractionField label="Penalizaciones" value={extraction.penalties} /> : null}
          </dl>
          <p className="extraction-review-status">Estado: {extraction.reviewStatus === 'pendiente' ? 'pendiente de revisión humana' : extraction.reviewStatus}</p>
          {!hideReferences && Object.keys(extraction.references).length > 0 ? (
            <div className="extraction-evidence">
              <p className="eyebrow">Evidencias</p>
              <ul>
                {Object.entries(extraction.references).map(([field, evidence]) => (
                  <li key={field}><strong>{getFieldLabel(field)}:</strong> página {evidence.page} — {evidence.fragment}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      ) : (
        <p className="empty-state">{getExtractionEmptyMessage(status)}</p>
      )}
    </section>
  )
}

function ExtractionField({ label, value, mono = false }: { label: string; value: string | null; mono?: boolean }) {
  return <div className="extraction-field"><dt>{label}</dt><dd className={`${mono ? 'mono' : ''} ${value ? '' : 'missing'}`}>{value ?? 'No especificado en el documento'}</dd></div>
}

function formatAmount(value: string | null): string | null {
  if (!value) return null
  const amount = Number(value.replace(',', '.'))
  return Number.isFinite(amount) ? new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(amount) : value
}

function formatBoolean(value: boolean | null): string | null {
  return value === null ? null : value ? 'Sí' : 'No'
}

function getExtractionStatusLabel(status: 'idle' | 'loading' | 'available' | 'missing' | 'error'): string {
  if (status === 'loading') return 'Cargando…'
  if (status === 'available') return 'Disponible'
  if (status === 'error') return 'Error'
  return status === 'missing' ? 'Pendiente' : ''
}

function getExtractionEmptyMessage(status: 'idle' | 'loading' | 'available' | 'missing' | 'error'): string {
  if (status === 'loading') return 'Consultando los datos extraídos…'
  if (status === 'error') return 'No se pudieron consultar los datos extraídos. La cuenta responsable puede reintentarlo desde “Extraer datos”.'
  return 'Este contrato todavía no tiene una extracción guardada.'
}

function getFieldLabel(field: string): string {
  const labels: Record<string, string> = {
    proveedor: 'Proveedor', cif: 'CIF', objeto: 'Objeto', importe_anual_sin_iva: 'Importe anual sin IVA',
    fecha_inicio: 'Fecha de inicio', fecha_fin: 'Fecha de fin', renovacion_automatica: 'Renovación automática', penalizaciones: 'Penalizaciones',
  }
  return labels[field] ?? field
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
