import { validatePdfFile } from './file-validation'

function createFile(name: string, type: string, size: number): File {
  return new File([new Uint8Array(size)], name, { type })
}

describe('validatePdfFile', () => {
  it('accepts a PDF with the expected MIME type', () => {
    expect(validatePdfFile(createFile('contrato.pdf', 'application/pdf', 10))).toEqual({ valid: true })
  })

  it('accepts a PDF when the browser omits the MIME type', () => {
    expect(validatePdfFile(createFile('contrato.pdf', '', 10))).toEqual({ valid: true })
  })

  it('rejects non-PDF files', () => {
    expect(validatePdfFile(createFile('contrato.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 10))).toEqual({
      valid: false,
      message: 'El archivo debe ser un PDF.',
    })
  })

  it('rejects empty files', () => {
    expect(validatePdfFile(createFile('contrato.pdf', 'application/pdf', 0))).toEqual({
      valid: false,
      message: 'El archivo está vacío.',
    })
  })

  it('enforces a configured size limit', () => {
    expect(validatePdfFile(createFile('contrato.pdf', 'application/pdf', 2048), { maxSizeBytes: 1024 })).toEqual({
      valid: false,
      message: 'El PDF supera el límite configurado de 0.0 MB.',
    })
  })
})
