import { useCallback, useEffect, useRef, useState } from 'react'
import {
  GlobalWorkerOptions,
  getDocument,
  type PageViewport,
  type PDFDocumentLoadingTask,
  type PDFDocumentProxy,
  type PDFPageProxy,
  type RenderTask,
} from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { downloadDocument } from '../../services/documents-api'

GlobalWorkerOptions.workerSrc = pdfWorkerUrl

export interface PdfCitationTarget {
  page: number
  fragment: string
}

interface PdfViewerProps {
  accessToken: string | null
  documentId: number
  documentName?: string
  citationTarget?: PdfCitationTarget
}

interface HighlightRect {
  left: number
  top: number
  width: number
  height: number
}

interface PdfTextItem {
  str: string
  transform: number[]
  width: number
  height: number
}

export function PdfViewer({ accessToken, documentId, documentName, citationTarget }: PdfViewerProps) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [matchState, setMatchState] = useState<'idle' | 'searching' | 'found' | 'not-found'>('idle')

  useEffect(() => {
    setMatchState(citationTarget ? 'searching' : 'idle')
  }, [citationTarget?.fragment, citationTarget?.page])

  useEffect(() => {
    let cancelled = false
    let loadingTask: PDFDocumentLoadingTask | null = null
    let loadedPdf: PDFDocumentProxy | null = null

    setPdf(null)
    setError(null)

    if (!accessToken) {
      setError('No se pudo validar la sesión para mostrar el PDF.')
      return () => {
        cancelled = true
      }
    }

    void downloadDocument(accessToken, documentId)
      .then(async (blob) => {
        if (cancelled) return
        loadingTask = getDocument({ data: await blob.arrayBuffer() })
        loadedPdf = await loadingTask.promise
        if (cancelled) {
          await loadedPdf.cleanup()
          return
        }
        setPdf(loadedPdf)
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : 'No se pudo cargar el PDF.')
        }
      })

    return () => {
      cancelled = true
      void loadingTask?.destroy()
      if (loadedPdf) void loadedPdf.cleanup()
    }
  }, [accessToken, documentId])

  const handleMatch = useCallback((found: boolean) => {
    setMatchState(found ? 'found' : 'not-found')
  }, [])

  return (
    <section aria-label={`Visor del PDF ${documentName ?? `documento ${documentId}`}`} className="panel-card document-viewer-card">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Documento original</p>
          <h2>Vista previa del PDF</h2>
        </div>
        <span className="panel-meta">{pdf ? `${pdf.numPages} páginas` : 'Cargando…'}</span>
      </div>
      {citationTarget && matchState === 'found' ? <div className="pdf-citation-status" role="status">Cita localizada en la página {citationTarget.page} y resaltada en amarillo.</div> : null}
      {citationTarget && matchState === 'not-found' ? <div className="pdf-citation-status pdf-citation-status-warning" role="status">No se encontró literalmente la cita en la capa de texto de la página {citationTarget.page}. Puede ser un PDF escaneado.</div> : null}
      <div className="document-viewer pdf-document-viewer" aria-live="polite">
        {pdf ? (
          <div className="pdf-page-list">
            {Array.from({ length: pdf.numPages }, (_, index) => {
              const pageNumber = index + 1
              return (
                <PdfPage
                  citationTarget={citationTarget?.page === pageNumber ? citationTarget : undefined}
                  key={pageNumber}
                  onMatch={citationTarget?.page === pageNumber ? handleMatch : undefined}
                  pageNumber={pageNumber}
                  pdf={pdf}
                />
              )
            })}
          </div>
        ) : error ? (
          <div className="document-viewer-state" role="alert">
            <strong>No se puede mostrar el PDF</strong>
            <p>{error}</p>
          </div>
        ) : (
          <div className="document-viewer-state">
            <span aria-hidden="true" className="document-viewer-spinner" />
            <strong>Preparando el visor…</strong>
            <p>Estamos cargando las páginas y la referencia de la cita.</p>
          </div>
        )}
      </div>
    </section>
  )
}

function PdfPage({
  citationTarget,
  onMatch,
  pageNumber,
  pdf,
}: {
  citationTarget?: PdfCitationTarget
  onMatch?: (found: boolean) => void
  pageNumber: number
  pdf: PDFDocumentProxy
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pageShellRef = useRef<HTMLDivElement>(null)
  const [viewport, setViewport] = useState<{ width: number; height: number } | null>(null)
  const [highlightRects, setHighlightRects] = useState<HighlightRect[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let renderTask: RenderTask | null = null
    let page: PDFPageProxy | null = null

    setViewport(null)
    setHighlightRects([])
    setError(null)

    void pdf.getPage(pageNumber)
      .then(async (loadedPage) => {
        page = loadedPage
        const pageViewport = page.getViewport({ scale: 1.35 })
        const canvas = canvasRef.current
        if (!canvas || cancelled) return

        const outputScale = Math.min(window.devicePixelRatio || 1, 2)
        canvas.width = Math.ceil(pageViewport.width * outputScale)
        canvas.height = Math.ceil(pageViewport.height * outputScale)
        canvas.style.width = `${pageViewport.width}px`
        canvas.style.height = `${pageViewport.height}px`
        setViewport({ width: pageViewport.width, height: pageViewport.height })

        const context = canvas.getContext('2d')
        if (!context) throw new Error('El navegador no permite renderizar el PDF.')
        context.setTransform(outputScale, 0, 0, outputScale, 0, 0)
        renderTask = page.render({ canvas, canvasContext: context, viewport: pageViewport })
        await renderTask.promise
        if (cancelled) return

        if (citationTarget) {
          const textContent = await page.getTextContent()
          const rects = getHighlightRects(textContent.items, pageViewport, citationTarget.fragment)
          if (!cancelled) {
            setHighlightRects(rects)
            onMatch?.(rects.length > 0)
            pageShellRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          }
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : 'No se pudo renderizar esta página.')
          onMatch?.(false)
        }
      })

    return () => {
      cancelled = true
      renderTask?.cancel()
      page?.cleanup()
    }
  }, [citationTarget, onMatch, pageNumber, pdf])

  return (
    <article className="pdf-page-shell" ref={pageShellRef} style={viewport ? { height: viewport.height, width: viewport.width } : undefined}>
      <canvas aria-label={`Página ${pageNumber}`} ref={canvasRef} />
      {highlightRects.map((rect, index) => <span aria-hidden="true" className="pdf-highlight-rect" key={`${pageNumber}-${index}`} style={rect} />)}
      {!viewport && !error ? <div className="pdf-page-state">Cargando página {pageNumber}…</div> : null}
      {error ? <div className="pdf-page-state pdf-page-state-error">{error}</div> : null}
    </article>
  )
}

function getHighlightRects(items: readonly unknown[], viewport: PageViewport, fragment: string): HighlightRect[] {
  const textItems = items.filter(isPdfTextItem)
  const target = normalizeForSearch(fragment)
  if (!target) return []

  let fullText = ''
  const ranges = textItems.map((item) => {
    const start = fullText.length
    const normalizedText = normalizeForSearch(item.str)
    fullText += normalizedText
    return { item, start, end: fullText.length }
  })

  const matchStart = fullText.indexOf(target)
  if (matchStart < 0) return []
  const matchEnd = matchStart + target.length

  return ranges
    .filter((range) => range.end > matchStart && range.start < matchEnd)
    .map(({ item }) => getTextItemRect(item, viewport))
}

function getTextItemRect(item: PdfTextItem, viewport: PageViewport): HighlightRect {
  const [, , c, d, e, f] = transform(viewport.transform, item.transform)
  const fontHeight = Math.max(Math.hypot(c, d), 10)
  const width = Math.max(item.width * viewport.scale, 8)
  const height = Math.max(item.height * viewport.scale, fontHeight, 12)
  const left = e
  const top = Math.min(f - fontHeight, f)
  return { left, top, width, height }
}

function transform(first: number[], second: number[]): number[] {
  return [
    first[0] * second[0] + first[2] * second[1],
    first[1] * second[0] + first[3] * second[1],
    first[0] * second[2] + first[2] * second[3],
    first[1] * second[2] + first[3] * second[3],
    first[0] * second[4] + first[2] * second[5] + first[4],
    first[1] * second[4] + first[3] * second[5] + first[5],
  ]
}

function isPdfTextItem(value: unknown): value is PdfTextItem {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<PdfTextItem>
  return typeof item.str === 'string'
    && Array.isArray(item.transform)
    && typeof item.width === 'number'
    && typeof item.height === 'number'
}

function normalizeForSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}€%]+/gu, '')
}
