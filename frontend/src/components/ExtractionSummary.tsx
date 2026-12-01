import { EXTRACTION_FIELDS, type ContractExtraction, type ExtractionValue } from '../types/contracts'

interface ExtractionSummaryProps {
  extraction: ContractExtraction
}

export function ExtractionSummary({ extraction }: ExtractionSummaryProps) {
  return (
    <section aria-labelledby="extraction-title" className="extraction-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Resultado del procesamiento</p>
          <h2 id="extraction-title">Datos extraídos</h2>
        </div>
      </div>

      <dl className="extraction-grid">
        {EXTRACTION_FIELDS.map((field) => {
          const value = formatExtractionValue(field.key, extraction[field.key])

          return (
            <div className="extraction-field" key={field.key}>
              <dt>{field.label}</dt>
              <dd className={`${field.mono ? 'mono' : ''} ${value.isMissing ? 'missing' : ''}`}>
                {value.text}
              </dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}

function formatExtractionValue(
  key: keyof ContractExtraction,
  value: ExtractionValue,
): { text: string; isMissing: boolean } {
  if (value === null || value === undefined || value === '') {
    return { text: 'No especificado en el documento', isMissing: true }
  }

  if (key === 'automaticRenewal' && typeof value === 'boolean') {
    return { text: value ? 'Sí' : 'No', isMissing: false }
  }

  if (key === 'annualAmountWithoutVat' && typeof value === 'number') {
    return {
      text: new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(value),
      isMissing: false,
    }
  }

  return { text: String(value), isMissing: false }
}
