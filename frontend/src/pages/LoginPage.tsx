import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getAuthErrorMessage } from '../services/auth-api'
import { useAuthStore } from '../stores/auth-store'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const signIn = useAuthStore((state) => state.signIn)
  const status = useAuthStore((state) => state.status)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const isSubmitting = status === 'loading'
  const passwordChanged = Boolean((location.state as { passwordChanged?: boolean } | null)?.passwordChanged)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!email.trim() || !password.trim()) {
      setError('Introduce un correo y una contraseña para continuar.')
      return
    }
    setError(null)

    try {
      await signIn(email.trim(), password)
      navigate('/', { replace: true })
    } catch (loginError) {
      setError(getAuthErrorMessage(loginError))
    }
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-brand">
          <div className="brand-mark" aria-hidden="true">B</div>
          <div><strong>Brezo Logística S.A.</strong><span>SSO corporativo</span></div>
        </div>
        <div className="login-heading">
          <p className="eyebrow">Acceso corporativo</p>
          <h1 id="login-title">Brezo Workspace</h1>
          <p>Plataforma interna de compras y contratos.</p>
        </div>
        {error ? <div className="feedback feedback-validation" role="alert">{error}</div> : null}
        {passwordChanged ? <div className="feedback feedback-processing" role="status">Contraseña actualizada. Inicia sesión de nuevo.</div> : null}
        <form className="login-form" onSubmit={handleSubmit}>
          <label htmlFor="email">Correo electrónico corporativo</label>
          <input id="email" onChange={(event) => setEmail(event.target.value)} type="email" value={email} />
          <label htmlFor="password">Contraseña</label>
          <input id="password" onChange={(event) => setPassword(event.target.value)} type="password" value={password} />
          <button className="button button-primary login-submit" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Conectando…' : 'Iniciar sesión'}
          </button>
        </form>
        <p className="login-footnote">El rol y la identidad se obtienen del servicio de acceso. Los datos de negocio siguen en modo demostración.</p>
      </section>
    </main>
  )
}
