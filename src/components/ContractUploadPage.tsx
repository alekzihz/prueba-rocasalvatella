import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { MAX_UPLOAD_SIZE_BYTES } from '../config'
import { formatFileSize, validatePdfFile } from '../lib/file-validation'
import { demoUploadResult } from '../demo/fixtures'
import type { ContractUploadResult } from '../types/contracts'
import { ExtractionSummary } from './ExtractionSummary'
import { AlertIcon, FileTextIcon, UploadCloudIcon, XIcon } from './icons'

type UploadErrorKind = 'validation'

type UploadUiState =
  | { kind: 'idle' }
  | { kind: 'selected'; file: File }
  | { kind: 'processing'; file: File }
  | { kind: 'completed'; file: File; result: ContractUploadResult }
  | { kind: 'error'; file?: File; errorKind: UploadErrorKind; message: string }

export function ContractUploadPage() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<UploadUiState>({ kind: 'idle' })
  const isBusy = state.kind === 'processing'

  function selectFile(file: File | undefined) {
    if (isBusy || !file) {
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

  function handleUpload() {
    if (state.kind !== 'selected') {
      return
    }

    const file = state.file
    setState({ kind: 'processing', file })
    window.setTimeout(() => {
      setState({ kind: 'completed', file, result: demoUploadResult })
    }, 650)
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
        <span className="breadcrumb-current">Nuevo contrato</span>
      </nav>

      <header className="content-page-header upload-page-header">
        <div>
          <p className="eyebrow">Gestión documental</p>
          <h1>Subir contrato</h1>
          <p className="content-page-description">Extrae automáticamente la información de tus contratos PDF.</p>
        </div>
      </header>

      <section
        aria-label="Selección de contrato PDF"
        className={`dropzone ${isBusy ? 'dropzone-disabled' : ''}`}
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleDrop}
      >
        <div className="upload-icon-wrap">
          <UploadCloudIcon size={30} />
        </div>
        <h2>Arrastra tu contrato aquí</h2>
        <p>Selecciona un documento PDF</p>
        <button
          className="button button-secondary"
          disabled={isBusy}
          onClick={() => fileInputRef.current?.click()}
          type="button"
        >
          Seleccionar archivo
        </button>
        <input
          accept="application/pdf,.pdf"
          className="visually-hidden"
          disabled={isBusy}
          onChange={handleInputChange}
          ref={fileInputRef}
          type="file"
        />
      </section>

      {state.kind === 'error' ? (
        <div aria-live="assertive" className={`feedback feedback-${state.errorKind}`} role="alert">
          <AlertIcon size={20} />
          <p>{state.message}</p>
          {state.file ? (
            <button aria-label="Quitar archivo" className="icon-button" onClick={reset} type="button">
              <XIcon size={18} />
            </button>
          ) : null}
        </div>
      ) : null}

      {state.kind === 'selected' || state.kind === 'processing' ? (
        <FileStatusCard onRemove={reset} onUpload={handleUpload} state={state} />
      ) : null}

      {state.kind === 'completed' ? (
        <>
          <div aria-live="polite" className="feedback feedback-processing" role="status">
            <AlertIcon size={20} />
            <p>Resultado de demostración. El backend no está conectado y la persistencia es desconocida.</p>
          </div>
          <ExtractionSummary extraction={state.result.extraction} />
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
    ? 'Listo para procesar'
    : 'Preparando vista previa…'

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
        {isProcessing ? <div aria-label="Preparando vista previa" className="progress-track progress-indeterminate" role="progressbar" /> : null}
      </div>
      {isSelected ? (
        <button aria-label="Quitar archivo" className="icon-button" onClick={onRemove} type="button">
          <XIcon size={18} />
        </button>
      ) : null}
      {isSelected ? (
        <button className="button button-primary process-button" onClick={onUpload} type="button">
          <span>Ver vista previa</span>
        </button>
      ) : null}
    </section>
  )
}
