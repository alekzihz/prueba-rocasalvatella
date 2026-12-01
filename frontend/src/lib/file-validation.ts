export interface FileValidationOptions {
  maxSizeBytes?: number
}

export type FileValidationResult =
  | { valid: true }
  | { valid: false; message: string }

const PDF_MIME_TYPE = 'application/pdf'

export function validatePdfFile(
  file: File | null | undefined,
  options: FileValidationOptions = {},
): FileValidationResult {
  if (!file) {
    return { valid: false, message: 'Selecciona un archivo PDF.' }
  }

  if (file.size === 0) {
    return { valid: false, message: 'El archivo está vacío.' }
  }

  const hasPdfExtension = file.name.toLowerCase().endsWith('.pdf')
  const hasInvalidMime = file.type !== '' && file.type !== PDF_MIME_TYPE

  if (!hasPdfExtension || hasInvalidMime) {
    return { valid: false, message: 'El archivo debe ser un PDF.' }
  }

  if (options.maxSizeBytes !== undefined && file.size > options.maxSizeBytes) {
    return {
      valid: false,
      message: `El PDF supera el límite configurado de ${formatMegabytes(options.maxSizeBytes)} MB.`,
    }
  }

  return { valid: true }
}

function formatMegabytes(bytes: number): string {
  const megabytes = bytes / 1024 / 1024
  return Number.isInteger(megabytes) ? String(megabytes) : megabytes.toFixed(1)
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`
  }

  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
