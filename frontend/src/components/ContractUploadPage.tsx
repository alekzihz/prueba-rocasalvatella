import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { Link } from 'react-router-dom'
import { MAX_UPLOAD_SIZE_BYTES } from '../config'
import { formatFileSize, validatePdfFile } from '../lib/file-validation'
import { ContractApiError, uploadContract } from '../services/contracts-api'
import { useAuthStore } from '../stores/auth-store'
import type { ContractUploadResult } from '../types/contracts'
import { AlertIcon, FileTextIcon, UploadCloudIcon, XIcon } from './icons'

type UploadErrorKind = 'validation' | 'authorization' | 'network' | 'service' | 'duplicate'

type UploadUiState =
  | { kind: 'idle' }
  | { kind: 'selected'; file: File }
  | { kind: 'processing'; file: File; progress: number }
  | { kind: 'completed'; file: File; result: ContractUploadResult; documentType: DocumentUploadType }
  | { kind: 'error'; file?: File; errorKind: UploadErrorKind; message: string }

type DocumentUploadType = 'contrato' | 'politica'

export function ContractUploadPage() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const accessToken = useAuthStore((state) => state.accessToken)
  const user = useAuthStore((state) => state.user)
  const [state, setState] = useState<UploadUiState>({ kind: 'idle' })
  const [documentType, setDocumentType] = useState<DocumentUploadType>('contrato')
  const isBusy = state.kind === 'processing'
  const canUpload = user?.role === 'responsable' && Boolean(accessToken)

  function selectFile(file: File | undefined) {
    if (isBusy || !canUpload || !file) {
      return
    }

    const validation = validatePdfFile(file, { maxSizeBytes: MAX_UPLOAD_SIZE_BYTES })

    if (!validation.valid) {
      setState({ kind: 'error', errorKind: 'validation', message: validation.message })
      return
    }

    setState({ kind: 'selected', file })
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    selectFile(event.target.files?.[0])
    event.target.value = ''
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    selectFile(event.dataTransfer.files[0])
  }

  async function handleUpload() {
    if (state.kind !== 'selected' || !accessToken) {
      return
    }

    if (!canUpload) {
      setState({
        kind: 'error',
        file: state.file,
        errorKind: 'authorization',
        message: 'Solo la cuenta responsable puede cargar documentos.',
      })
      return
    }

    const file = state.file
    setState({ kind: 'processing', file, progress: 0 })

    try {
      const result = await uploadContract(file, {
        accessToken,
        documentType,
        onUploadProgress: (progress) => {
          setState((current) => current.kind === 'processing' ? { ...current, progress } : current)
        },
      })
      setState({ kind: 'completed', file, result, documentType })
    } catch (error) {
      setState({
        kind: 'error',
        file,
        errorKind: getUploadErrorKind(error),
        message: getUploadErrorMessage(error),
      })
    }
  }

  function reset() {
    if (!isBusy) {
      setState({ kind: 'idle' })
    }
  }

  return (
    <div className="content-page upload-page">
      <nav aria-label="Migas de pan" className="breadcrumb">
        <span>Workspace</span>
        <span aria-hidden="true">/</span>
        <span>Contratos</span>
        <span aria-hidden="true">/</span>
        <span className="breadcrumb-current">Nuevo documento</span>
      </nav>

      <header className="content-page-header upload-page-header">
        <div>
          <p className="eyebrow">Gestión documental</p>
          <h1>{documentType === 'contrato' ? 'Subir contrato' : 'Subir política de compras'}</h1>
          <p className="content-page-description">Carga un PDF para incorporarlo al catálogo documental.</p>
        </div>
      </header>

      <fieldset className="upload-type-selector" disabled={isBusy || !canUpload}>
        <legend>Tipo de documento</legend>
        <label className={documentType === 'contrato' ? 'upload-type-option upload-type-option-active' : 'upload-type-option'}>
          <input checked={documentType === 'contrato'} name="document-type" onChange={() => setDocumentType('contrato')} type="radio" />
          <span>Contrato</span>
        </label>
        <label className={documentType === 'politica' ? 'upload-type-option upload-type-option-active' : 'upload-type-option'}>
          <input checked={documentType === 'politica'} name="document-type" onChange={() => setDocumentType('politica')} type="radio" />
          <span>Política de compras</span>
        </label>
      </fieldset>

      <section
        aria-label={`Selección de ${documentType} PDF`}
        className={`dropzone ${isBusy || !canUpload ? 'dropzone-disabled' : ''}`}
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleDrop}
      >
        <div className="upload-icon-wrap">
          <UploadCloudIcon size={30} />
        </div>
        <h2>Arrastra tu documento aquí</h2>
        <p>Selecciona un documento PDF</p>
        <button
          className="button button-secondary"
          disabled={isBusy || !canUpload}
          onClick={() => fileInputRef.current?.click()}
          type="button"
        >
          Seleccionar archivo
        </button>
        <input
          accept="application/pdf,.pdf"
          className="visually-hidden"
          disabled={isBusy || !canUpload}
          onChange={handleInputChange}
          ref={fileInputRef}
          type="file"
        />
      </section>

      {state.kind === 'error' ? (
        <>
          <div aria-live="assertive" className={`feedback feedback-${state.errorKind}`} role="alert">
            <AlertIcon size={20} />
            <p>{state.message}</p>
            {state.file && state.errorKind !== 'duplicate' ? (
              <button aria-label="Quitar archivo" className="icon-button" onClick={reset} type="button">
                <XIcon size={18} />
              </button>
            ) : null}
          </div>
          {state.errorKind === 'duplicate' ? (
            <button className="button button-danger duplicate-reset-button" onClick={reset} type="button">
              Subir otro documento
            </button>
          ) : null}
        </>
      ) : null}

      {state.kind === 'selected' || state.kind === 'processing' ? (
        <FileStatusCard onRemove={reset} onUpload={handleUpload} state={state} />
      ) : null}

      {!canUpload ? (
        <div aria-live="polite" className="feedback feedback-validation" role="status">
          <AlertIcon size={20} />
          <p>La cuenta autenticada no tiene permisos para cargar documentos. Se requiere el rol responsable.</p>
        </div>
      ) : null}

      {state.kind === 'completed' ? (
        <>
          <div aria-live="polite" className="feedback feedback-success" role="status">
            <AlertIcon size={20} />
            <p>Documento almacenado. Abre el detalle del contrato para ejecutar o consultar su extracción estructurada.</p>
          </div>
          <section aria-label="Resultado de la carga" className="extraction-card upload-result-card">
            <p className="eyebrow">Resultado de la carga</p>
            <h2>{state.file.name}</h2>
            <dl className="detail-fields">
              <div><dt>ID documental</dt><dd className="mono">{state.result.documentId ?? 'No devuelto'}</dd></div>
              <div><dt>Tipo</dt><dd>{getDocumentTypeLabel(state.documentType)}</dd></div>
              <div><dt>Extracción</dt><dd>Disponible desde el detalle del documento</dd></div>
            </dl>
          </section>
          {state.result.documentId && Number.isInteger(Number(state.result.documentId)) ? <Link className="button button-secondary" to={`/documentos/${state.result.documentId}`}>Ver ficha y datos extraídos</Link> : null}
          <button className="button button-ghost reset-button" onClick={reset} type="button">
            Subir otro contrato
          </button>
        </>
      ) : null}
    </div>
  )
}

function FileStatusCard({
  state,
  onRemove,
  onUpload,
}: {
  state: Exclude<UploadUiState, { kind: 'idle' } | { kind: 'error' } | { kind: 'completed' }>
  onRemove: () => void
  onUpload: () => void
}) {
  const isSelected = state.kind === 'selected'
  const isProcessing = state.kind === 'processing'
  const statusText = isSelected
    ? 'Listo para enviar'
    : `Subiendo… ${state.progress}%`

  return (
    <section aria-live="polite" aria-label="Estado del archivo" className="file-status-card">
      <div className="file-icon-wrap">
        <FileTextIcon size={20} />
      </div>
      <div className="file-details">
        <div className="file-heading">
          <strong>{state.file.name}</strong>
          <span>{formatFileSize(state.file.size)}</span>
        </div>
        <p>{statusText}</p>
        {isProcessing ? <div aria-label={`Subida ${state.progress}%`} className="progress-track" role="progressbar" aria-valuemax={100} aria-valuemin={0} aria-valuenow={state.progress}><span style={{ width: `${state.progress}%` }} /></div> : null}
      </div>
      {isSelected ? (
        <button aria-label="Quitar archivo" className="icon-button" onClick={onRemove} type="button">
          <XIcon size={18} />
        </button>
      ) : null}
      {isSelected ? (
        <button className="button button-primary process-button" onClick={onUpload} type="button">
          <span>Subir documento</span>
        </button>
      ) : null}
    </section>
  )
}

function getUploadErrorKind(error: unknown): UploadErrorKind {
  if (error instanceof ContractApiError && error.status === 422) return 'duplicate'
  if (error instanceof ContractApiError && error.kind === 'network') return 'network'
  if (error instanceof ContractApiError && (error.status === 401 || error.status === 403)) return 'authorization'
  return 'service'
}

function getUploadErrorMessage(error: unknown): string {
  if (!(error instanceof ContractApiError)) return 'No se pudo cargar el documento.'
  if (error.kind === 'network') return 'No se pudo conectar con el servicio. Comprueba que la API esté en ejecución.'
  if (error.status === 401) return 'La sesión ha caducado. Inicia sesión de nuevo.'
  if (error.status === 403) return 'La cuenta autenticada no tiene permisos para cargar documentos.'
  return error.message
}

function getDocumentTypeLabel(type: DocumentUploadType): string {
  return type === 'contrato' ? 'Contrato' : 'Política de compras'
}
