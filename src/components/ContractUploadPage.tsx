import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { MAX_UPLOAD_SIZE_BYTES } from '../config'
import { formatFileSize, validatePdfFile } from '../lib/file-validation'
import {
  ContractApiError,
  uploadContract,
} from '../services/contracts-api'
import type { ContractUploadResult } from '../types/contracts'
import { ExtractionSummary } from './ExtractionSummary'
import { AlertIcon, CheckIcon, FileTextIcon, UploadCloudIcon, XIcon } from './icons'

type UploadErrorKind = 'validation' | 'network' | 'processing'

type UploadUiState =
  | { kind: 'idle' }
  | { kind: 'selected'; file: File }
  | { kind: 'uploading'; file: File; progress: number }
  | { kind: 'processing'; file: File }
  | { kind: 'completed'; file: File; result: ContractUploadResult }
  | { kind: 'error'; file?: File; errorKind: UploadErrorKind; message: string }

export function ContractUploadPage() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<UploadUiState>({ kind: 'idle' })
  const isBusy = state.kind === 'uploading' || state.kind === 'processing'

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

  async function handleUpload() {
    if (state.kind !== 'selected') {
      return
    }

    const file = state.file
    setState({ kind: 'uploading', file, progress: 0 })

    try {
      const result = await uploadContract(file, {
        onUploadProgress: (progress) => {
          setState((currentState) =>
            currentState.kind === 'uploading'
              ? { ...currentState, progress }
              : currentState,
          )
        },
        onUploadComplete: () => {
          setState((currentState) =>
            currentState.kind === 'uploading'
              ? { kind: 'processing', file: currentState.file }
              : currentState,
          )
        },
      })

      setState({ kind: 'completed', file, result })
    } catch (error) {
      setState({
        kind: 'error',
        file,
        errorKind: getErrorKind(error),
        message: getErrorMessage(error),
      })
    }
  }

  function reset() {
    if (!isBusy) {
      setState({ kind: 'idle' })
    }
  }

  return (
    <main className="page-shell">
      <nav aria-label="Migas de pan" className="breadcrumb">
        <span>Workspace</span>
        <span aria-hidden="true">/</span>
        <span>Contratos</span>
        <span aria-hidden="true">/</span>
        <span className="breadcrumb-current">Nuevo contrato</span>
      </nav>

      <header className="page-header">
        <p className="eyebrow">Gestión documental</p>
        <h1>Subir contrato</h1>
        <p>Extrae automáticamente la información de tus contratos PDF.</p>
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

      {state.kind === 'selected' || state.kind === 'uploading' || state.kind === 'processing' ? (
        <FileStatusCard onRemove={reset} onUpload={handleUpload} state={state} />
      ) : null}

      {state.kind === 'completed' ? (
        <>
          {state.result.persisted === true ? (
            <div aria-live="polite" className="persistence-confirmation" role="status">
              <CheckIcon size={18} />
              <span>El contrato se ha guardado correctamente.</span>
            </div>
          ) : (
            <div aria-live="polite" className="feedback feedback-processing" role="status">
              <AlertIcon size={20} />
              <p>El backend devolvió la extracción, pero no confirmó la persistencia.</p>
            </div>
          )}
          <ExtractionSummary extraction={state.result.extraction} />
          <button className="button button-ghost reset-button" onClick={reset} type="button">
            Subir otro contrato
          </button>
        </>
      ) : null}
    </main>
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
  const isUploading = state.kind === 'uploading'
  const isProcessing = state.kind === 'processing'
  const progress = isUploading ? state.progress : null
  const statusText = isSelected
    ? 'Listo para procesar'
    : isUploading
      ? 'Subiendo archivo…'
      : 'Extrayendo información…'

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
        {isUploading ? (
          <div aria-label={`Subida completada al ${progress}%`} className="progress-track" role="progressbar" aria-valuemax={100} aria-valuemin={0} aria-valuenow={progress ?? 0}>
            <span style={{ width: `${progress ?? 0}%` }} />
          </div>
        ) : null}
        {isProcessing ? <div aria-label="Procesamiento en curso" className="progress-track progress-indeterminate" role="progressbar" /> : null}
      </div>
      {isSelected ? (
        <button aria-label="Quitar archivo" className="icon-button" onClick={onRemove} type="button">
          <XIcon size={18} />
        </button>
      ) : null}
      {isSelected ? (
        <button className="button button-primary process-button" onClick={onUpload} type="button">
          <span>Extraer información</span>
        </button>
      ) : null}
    </section>
  )
}

function getErrorKind(error: unknown): UploadErrorKind {
  if (error instanceof ContractApiError && error.kind === 'network') {
    return 'network'
  }

  return 'processing'
}

function getErrorMessage(error: unknown): string {
  if (error instanceof ContractApiError) {
    return error.message
  }

  return 'No se pudo procesar el contrato. Revisa el PDF e inténtalo de nuevo.'
}
