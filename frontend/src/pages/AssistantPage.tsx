import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AssistantApiError,
  askAssistant,
  getAssistantHistory,
  type AssistantConversation,
} from '../services/assistant-api'
import { listAllDocuments } from '../services/documents-api'
import { useAuthStore } from '../stores/auth-store'
import { PageFrame } from '../components/layout/PageFrame'
import { assistantFaq, ASSISTANT_FAQ_SOURCE, ASSISTANT_FAQ_VERSION } from '../data/assistant-faq'

interface AssistantPageProps { mode: 'consult' | 'manage' }

interface Message {
  role: 'user' | 'assistant'
  text: string
  citations?: AssistantConversation['citations']
}

type AssistantStatus = 'idle' | 'asking' | 'answered' | 'no-evidence' | 'forbidden' | 'error'

export function AssistantPage({ mode }: AssistantPageProps) {
  const isManage = mode === 'manage'
  const accessToken = useAuthStore((state) => state.accessToken)
  const user = useAuthStore((state) => state.user)
  const canOpenCitations = user?.role !== 'solicitante'
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [history, setHistory] = useState<AssistantConversation[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [documentNames, setDocumentNames] = useState<Record<number, string>>({})
  const [selectedConversationId, setSelectedConversationId] = useState<number | null>(null)
  const [status, setStatus] = useState<AssistantStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isManage || !accessToken) return

    let active = true
    setDocumentNames({})
    setHistoryLoading(true)
    void getAssistantHistory(accessToken)
      .then((conversations) => {
        if (!active) return
        setHistory(conversations)
        if (conversations[0]) {
          setSelectedConversationId(conversations[0].conversationId)
          setMessages(conversationMessages(conversations[0]))
          setStatus(isNoEvidence(conversations[0].answer) ? 'no-evidence' : 'answered')
        }
      })
      .catch((caught: unknown) => {
        if (active) setHistoryError(getErrorMessage(caught))
      })
      .finally(() => {
        if (active) setHistoryLoading(false)
      })

    if (!canOpenCitations) return () => { active = false }

    void listAllDocuments(accessToken)
      .then((documents) => {
        if (!active) return
        setDocumentNames(Object.fromEntries(documents.map((document) => [document.id, document.name])))
      })
      .catch(() => {
        // Las citas mantienen el ID como fallback si el catálogo no está disponible.
      })

    return () => {
      active = false
    }
  }, [accessToken, isManage, canOpenCitations])

  function startNewConsultation(): void {
    setQuestion('')
    setMessages([])
    setSelectedConversationId(null)
    setError(null)
    setStatus('idle')
  }

  function selectConversation(conversation: AssistantConversation): void {
    setSelectedConversationId(conversation.conversationId)
    setMessages(conversationMessages(conversation))
    setQuestion('')
    setError(null)
    setStatus(isNoEvidence(conversation.answer) ? 'no-evidence' : 'answered')
  }

  async function submitQuestion(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const normalizedQuestion = question.trim()
    if (isManage || !normalizedQuestion || status === 'asking') return

    if (!accessToken) {
      setError('La sesión ha caducado. Inicia sesión de nuevo.')
      setStatus('error')
      return
    }

    setMessages((current) => [...current, { role: 'user', text: normalizedQuestion }])
    setSelectedConversationId(null)
    setQuestion('')
    setError(null)
    setStatus('asking')

    try {
      const result = await askAssistant(accessToken, normalizedQuestion)
      const conversation: AssistantConversation = {
        ...result,
        question: normalizedQuestion,
        createdAt: new Date().toISOString(),
      }
      setMessages((current) => [...current, {
        role: 'assistant',
        text: result.answer,
        citations: result.citations,
      }])
      setHistory((current) => [conversation, ...current.filter((item) => item.conversationId !== conversation.conversationId)].slice(0, 20))
      setSelectedConversationId(conversation.conversationId)
      setStatus(isNoEvidence(result.answer) ? 'no-evidence' : 'answered')
    } catch (caught) {
      setError(getErrorMessage(caught))
      setStatus(caught instanceof AssistantApiError && caught.status === 403 ? 'forbidden' : 'error')
    }
  }

  return (
    <PageFrame
      actions={isManage
        ? <Link className="button button-ghost" to="/intelligence/consultar">Cambiar a consultar</Link>
        : <Link className="button button-ghost" to="/intelligence/gestionar">Gestionar una solicitud</Link>}
      description={isManage ? 'Agente guiado para preparar una solicitud de compra.' : user?.role === 'solicitante' ? 'Consulta todos los contratos y recibe respuestas con fragmentos de texto.' : 'Consulta documental con respuestas y documentos citados.'}
      eyebrow="Brezo Intelligence"
      title="Brezo Intelligence"
    >
      <div className="assistant-layout">
        <aside className="panel-card assistant-history">
          <div className="panel-heading">
            <h2>Historial reciente</h2>
            {!isManage ? <button className="button button-ghost button-small" type="button" onClick={startNewConsultation}>Nueva consulta</button> : null}
          </div>
          {isManage ? (
            <div className="assistant-empty">El agente de solicitudes todavía no está conectado al servicio.</div>
          ) : historyLoading ? (
            <div className="assistant-empty" role="status">Cargando tus consultas…</div>
          ) : history.length ? history.map((conversation) => (
            <button
              className={`history-item${selectedConversationId === conversation.conversationId ? ' history-item-active' : ''}`}
              key={conversation.conversationId}
              type="button"
              onClick={() => selectConversation(conversation)}
            >
              <strong>{conversation.question}</strong>
              <span>{formatConversationDate(conversation.createdAt)}</span>
            </button>
          )) : (
            <div className="assistant-empty">{historyError ?? 'Todavía no hay consultas guardadas para este usuario.'}</div>
          )}
          {history.length > 0 && historyError ? <div className="assistant-error" role="alert">{historyError}</div> : null}
          {!isManage && canOpenCitations ? (
            <section className="assistant-faq" aria-labelledby="assistant-faq-heading">
              <div className="assistant-faq-heading">
                <h3 id="assistant-faq-heading">Preguntas frecuentes</h3>
                <span>{ASSISTANT_FAQ_VERSION}</span>
              </div>
              {assistantFaq.map((item) => (
                <details className="assistant-faq-item" key={item.id}>
                  <summary>{item.question}</summary>
                  <p>{item.answer}</p>
                </details>
              ))}
              <small>Fuente vigente: {ASSISTANT_FAQ_SOURCE}. La referencia de 15.000 € de 2024 está sustituida.</small>
            </section>
          ) : null}
        </aside>

        <section className="panel-card assistant-conversation" aria-label="Conversación con el asistente">
          {isManage ? (
            <div className="assistant-empty assistant-empty-main">
              <h2>Agente de solicitudes</h2>
              <p>Este flujo necesita sus endpoints de compras antes de poder preparar o confirmar una solicitud.</p>
            </div>
          ) : messages.length ? messages.map((message, index) => (
            <div className={`assistant-message assistant-message-${message.role}`} key={`${message.role}-${index}`}>
              <p>{message.text}</p>
              {message.citations?.map((citation, citationIndex) => (
                <div className="citation-card" key={`${citation.documentId ?? 'evidencia'}-${citation.page ?? citationIndex}-${citationIndex}`}>
                  {canOpenCitations && citation.documentId !== undefined && citation.page !== undefined ? (
                    <Link
                      state={{ citation: { fragment: citation.fragment, page: citation.page } }}
                      to={`/documentos/${citation.documentId}`}
                    >
                      {documentNames[citation.documentId] ?? `Documento ${citation.documentId}`} · página {citation.page}
                    </Link>
                  ) : null}
                  <span>{citation.fragment}</span>
                </div>
              ))}
            </div>
          )) : (
            <div className="assistant-empty assistant-empty-main">
              <h2>{user?.role === 'solicitante' ? 'Consulta los contratos' : 'Consulta la documentación autorizada'}</h2>
              <p>{user?.role === 'solicitante' ? 'Pregunta sobre cualquiera de los contratos. Recibirás la respuesta y fragmentos de texto, sin acceso al documento citado.' : 'Escribe una pregunta sobre contratos o política de compras. La respuesta usará evidencia disponible para tu rol.'}</p>
            </div>
          )}

          {status === 'asking' ? <div className="assistant-processing" role="status">Consultando la documentación…</div> : null}
          {error ? <div className="assistant-error" role="alert">{error}</div> : null}
          {status === 'no-evidence' ? <div className="assistant-info" role="status">No se encontró evidencia autorizada suficiente para esta consulta.</div> : null}

          {!isManage ? (
            <form className="assistant-composer" onSubmit={submitQuestion}>
              <label className="sr-only" htmlFor="assistant-question">Escribe tu consulta</label>
              <textarea
                id="assistant-question"
                disabled={status === 'asking'}
                placeholder={user?.role === 'solicitante' ? 'Pregunta sobre los contratos…' : 'Pregunta sobre contratos o política…'}
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    event.currentTarget.form?.requestSubmit()
                  }
                }}
              />
              <button className="button button-primary" disabled={status === 'asking' || !question.trim()} type="submit">
                {status === 'asking' ? 'Consultando…' : 'Preguntar'}
              </button>
            </form>
          ) : null}
        </section>
      </div>
    </PageFrame>
  )
}

function conversationMessages(conversation: AssistantConversation): Message[] {
  return [
    { role: 'user', text: conversation.question },
    { role: 'assistant', text: conversation.answer, citations: conversation.citations },
  ]
}

function formatConversationDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible'
  return new Intl.DateTimeFormat('es-ES', { dateStyle: 'short', timeStyle: 'short' }).format(date)
}

function isNoEvidence(answer: string): boolean {
  return answer.toLowerCase().includes('no hay evidencia documental autorizada')
}

function getErrorMessage(error: unknown): string {
  if (error instanceof AssistantApiError) {
    if (error.kind === 'network') return 'No se pudo conectar con el asistente. Comprueba que la API esté en ejecución.'
    return error.message
  }
  return 'No se pudo completar la consulta. Inténtalo de nuevo.'
}
