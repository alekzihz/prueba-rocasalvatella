import { API_BASE_URL, CONTRACT_UPLOAD_ENDPOINT, getContractUploadUrl } from '../config'
import type {
  ContractExtraction,
  ContractUploadResult,
  ExtractionValue,
} from '../types/contracts'

export type UploadProgressHandler = (progress: number) => void

export interface UploadContractOptions {
  accessToken?: string
  documentType?: 'contrato' | 'politica'
  onUploadProgress?: UploadProgressHandler
  onUploadComplete?: () => void
}

export type ContractApiErrorKind = 'network' | 'http' | 'invalid-response' | 'aborted'

export class ContractApiError extends Error {
  readonly kind: ContractApiErrorKind
  readonly status?: number

  constructor(message: string, kind: ContractApiErrorKind, status?: number) {
    super(message)
    this.name = 'ContractApiError'
    this.kind = kind
    this.status = status
  }
}

export function uploadContract(
  file: File,
  options: UploadContractOptions = {},
): Promise<ContractUploadResult> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    let uploadCompletionNotified = false

    request.open('POST', getContractUploadUrl())
    request.responseType = 'text'
    request.setRequestHeader('Accept', 'application/json')
    if (options.accessToken) {
      request.setRequestHeader('Authorization', `Bearer ${options.accessToken}`)
    }

    request.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) {
        options.onUploadProgress?.(Math.round((event.loaded / event.total) * 100))
      }
    })

    request.upload.addEventListener('load', () => {
      if (!uploadCompletionNotified) {
        uploadCompletionNotified = true
        options.onUploadProgress?.(100)
        options.onUploadComplete?.()
      }
    })

    request.addEventListener('load', () => {
      if (request.status < 200 || request.status >= 300) {
        reject(
          new ContractApiError(
            getHttpErrorMessage(request.status),
            'http',
            request.status,
          ),
        )
        return
      }

      try {
        const payload: unknown = request.responseText ? JSON.parse(request.responseText) : null
        resolve(normalizeContractUploadResponse(payload))
      } catch {
        reject(
          new ContractApiError(
            'El servicio devolvió una respuesta no válida.',
            'invalid-response',
            request.status,
          ),
        )
      }
    })

    request.addEventListener('error', () => {
      reject(
        new ContractApiError(
          `No se pudo conectar con el servicio en ${API_BASE_URL || 'la API configurada'}.`,
          'network',
        ),
      )
    })

    request.addEventListener('abort', () => {
      reject(new ContractApiError('La subida fue cancelada.', 'aborted'))
    })

    const formData = new FormData()
    formData.append('tipo', options.documentType ?? 'contrato')
    formData.append('archivo', file, file.name)
    request.send(formData)
  })
}

export function normalizeContractUploadResponse(payload: unknown): ContractUploadResult {
  if (!isRecord(payload)) {
    throw new Error('La respuesta de contratos no tiene un objeto JSON válido.')
  }

  const data = isRecord(payload.data) ? payload.data : payload
  const nestedDocument = isRecord(data.document) ? data.document : undefined
  const extractionSource = firstRecord(data.extraction, data.contract, nestedDocument, data) ?? {}

  return {
    documentId: firstIdentifier(
      data.document_id,
      data.documentId,
      nestedDocument?.id,
      data.id,
    ),
    status: firstString(data.status, data.state, nestedDocument?.status),
    persisted: firstBoolean(data.persisted, data.is_persisted, nestedDocument?.persisted),
    extraction: {
      provider: firstValue(extractionSource.provider, extractionSource.proveedor, extractionSource.supplier),
      cif: firstValue(extractionSource.cif, extractionSource.tax_id, extractionSource.taxId),
      contractObject: firstValue(
        extractionSource.contract_object,
        extractionSource.contractObject,
        extractionSource.objeto,
        extractionSource.objeto_contrato,
      ),
      annualAmountWithoutVat: firstValue(
        extractionSource.annual_amount_without_vat,
        extractionSource.annualAmountWithoutVat,
        extractionSource.importe_anual_sin_iva,
      ),
      startDate: firstValue(extractionSource.start_date, extractionSource.startDate, extractionSource.fecha_inicio),
      endDate: firstValue(extractionSource.end_date, extractionSource.endDate, extractionSource.fecha_fin),
      automaticRenewal: firstValue(
        extractionSource.automatic_renewal,
        extractionSource.automaticRenewal,
        extractionSource.renovacion_automatica,
      ),
      penalties: firstValue(extractionSource.penalties, extractionSource.penalizaciones),
    },
    raw: payload,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function firstRecord(...values: unknown[]): Record<string, unknown> | undefined {
  return values.find(isRecord)
}

function firstString(...values: unknown[]): string | null {
  const value = values.find((candidate) => typeof candidate === 'string' && candidate.trim() !== '')
  return typeof value === 'string' ? value : null
}

function firstIdentifier(...values: unknown[]): string | null {
  const value = values.find(
    (candidate) =>
      (typeof candidate === 'string' && candidate.trim() !== '') || typeof candidate === 'number',
  )
  return typeof value === 'number' ? String(value) : typeof value === 'string' ? value : null
}

function firstBoolean(...values: unknown[]): boolean | null {
  const value = values.find((candidate) => typeof candidate === 'boolean')
  return typeof value === 'boolean' ? value : null
}

function firstValue(...values: unknown[]): ExtractionValue {
  const value = values.find((candidate) =>
    typeof candidate === 'string' ||
    typeof candidate === 'number' ||
    typeof candidate === 'boolean',
  )

  return value === undefined ? null : value
}

export function getHttpErrorMessage(status: number): string {
  if (status === 401 || status === 403) {
    return 'No tienes autorización para subir contratos.'
  }

  if (status === 413) {
    return 'El servicio rechazó el archivo por superar su límite de tamaño.'
  }

  if (status === 409 || status === 422) {
    return 'El archivo ya existe. El contenido de cada documento debe ser único; selecciona otro archivo.'
  }

  if (status >= 400 && status < 500) {
    return 'El servicio rechazó el contrato. Revisa el archivo e inténtalo de nuevo.'
  }

  return 'El servicio no pudo procesar el contrato.'
}

export { CONTRACT_UPLOAD_ENDPOINT }
