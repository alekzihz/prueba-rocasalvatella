import { useEffect, useRef } from 'react'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  busy?: boolean
  busyLabel?: string
  confirmClassName?: string
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'No',
  busy = false,
  busyLabel = 'Procesando…',
  confirmClassName = 'button-danger',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    cancelButtonRef.current?.focus()
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [busy, onCancel, open])

  if (!open) return null

  return (
    <div className="dialog-backdrop" role="presentation">
      <div aria-describedby="confirm-dialog-description" aria-labelledby="confirm-dialog-title" aria-modal="true" className="confirm-dialog" role="dialog">
        <p className="eyebrow">Confirmación requerida</p>
        <h2 id="confirm-dialog-title">{title}</h2>
        <p id="confirm-dialog-description">{description}</p>
        <div className="dialog-actions">
          <button className="button button-ghost" disabled={busy} onClick={onCancel} ref={cancelButtonRef} type="button">{cancelLabel}</button>
          <button className={`button ${confirmClassName}`} disabled={busy} onClick={onConfirm} type="button">{busy ? busyLabel : confirmLabel}</button>
        </div>
      </div>
    </div>
  )
}
