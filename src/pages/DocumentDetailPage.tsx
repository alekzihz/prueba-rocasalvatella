import { Link, useLocation, useParams } from 'react-router-dom'
import { PageFrame } from '../components/layout/PageFrame'
import type { DocumentRecord } from '../services/documents-api'

export function DocumentDetailPage() {
  const { documentId } = useParams()
  const location = useLocation()
  const document = (location.state as { document?: DocumentRecord } | null)?.document

  return (
    <PageFrame
      actions={<Link className="button button-ghost" to="/contratos">Volver al catálogo</Link>}
      description="Consulta los metadatos del documento seleccionado."
      eyebrow="Gestión documental"
      title={document?.name ?? `Documento ${documentId ?? ''}`}
    >
      <section className="panel-card document-detail-card">
        <div className="panel-heading"><div><p className="eyebrow">Documento</p><h2>Ficha documental</h2></div><span className="panel-meta">Backend</span></div>
        <dl className="detail-fields">
          <div><dt>ID</dt><dd className="mono">{document?.id ?? documentId ?? 'No disponible'}</dd></div>
          <div><dt>Nombre</dt><dd>{document?.name ?? 'No disponible al recargar la vista'}</dd></div>
          <div><dt>Tipo</dt><dd>{document ? getDocumentTypeLabel(document.type) : 'No disponible'}</dd></div>
        </dl>
        <div className="demo-notice" role="status">El backend actual todavía no expone un endpoint de lectura o descarga del PDF. Esta vista muestra únicamente los metadatos disponibles.</div>
      </section>
    </PageFrame>
  )
}

function getDocumentTypeLabel(type: DocumentRecord['type']): string {
  return type === 'contrato' ? 'Contrato' : 'Política de compras'
}
