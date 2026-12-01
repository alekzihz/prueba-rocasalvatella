import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { getPasswordChangeErrorMessage } from '../services/auth-api'
import { useAuthStore } from '../stores/auth-store'

export function FirstAccessPage() {
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const changePassword = useAuthStore((state) => state.changePassword)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!currentPassword || !newPassword || !confirmation) {
      setError('Completa todos los campos para continuar.')
      return
    }

    if (newPassword !== confirmation) {
      setError('La confirmación no coincide con la nueva contraseña.')
      return
    }

    if (currentPassword === newPassword) {
      setError('La nueva contraseña debe ser distinta de la actual.')
      return
    }

    setError(null)
    setIsSubmitting(true)

    try {
      await changePassword(currentPassword, newPassword)
      navigate('/login', { replace: true, state: { passwordChanged: true } })
    } catch (changeError) {
      setError(getPasswordChangeErrorMessage(changeError))
      setIsSubmitting(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="first-access-title">
        <div className="login-brand">
          <div className="brand-mark" aria-hidden="true">B</div>
          <div><strong>Brezo Logística S.A.</strong><span>Seguridad de la cuenta</span></div>
        </div>
        <div className="login-heading">
          <p className="eyebrow">Primer acceso</p>
          <h1 id="first-access-title">Actualiza tu contraseña</h1>
          <p>La cuenta {user?.email ?? 'actual'} necesita cambiar la contraseña inicial antes de continuar.</p>
        </div>
        {error ? <div className="feedback feedback-validation" role="alert">{error}</div> : null}
        <form className="login-form" onSubmit={handleSubmit}>
          <label htmlFor="current-password">Contraseña actual</label>
          <input
            autoComplete="current-password"
            id="current-password"
            onChange={(event) => setCurrentPassword(event.target.value)}
            type="password"
            value={currentPassword}
          />
          <label htmlFor="new-password">Nueva contraseña</label>
          <input
            autoComplete="new-password"
            id="new-password"
            onChange={(event) => setNewPassword(event.target.value)}
            type="password"
            value={newPassword}
          />
          <label htmlFor="password-confirmation">Repite la nueva contraseña</label>
          <input
            autoComplete="new-password"
            id="password-confirmation"
            onChange={(event) => setConfirmation(event.target.value)}
            type="password"
            value={confirmation}
          />
          <button className="button button-primary login-submit" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Actualizando…' : 'Cambiar contraseña'}
          </button>
        </form>
        <p className="login-footnote">Al completar el cambio se cerrará la sesión actual y tendrás que iniciar sesión de nuevo.</p>
      </section>
    </main>
  )
}
