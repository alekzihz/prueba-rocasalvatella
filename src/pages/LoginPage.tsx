import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import type { DemoRole } from '../demo/fixtures'
import { useAuthStore } from '../stores/auth-store'

export function LoginPage() {
  const navigate = useNavigate()
  const setAuthenticated = useAuthStore((state) => state.setAuthenticated)
  const [role, setRole] = useState<DemoRole>('comprador')
  const [email, setEmail] = useState('elena.navarro@brezo-logistica.es')
  const [password, setPassword] = useState('demo')
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!email.trim() || !password.trim()) {
      setError('Introduce un correo y una contraseña para continuar.')
      return
    }
    setError(null)
    setAuthenticated(role)
    navigate('/')
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-brand">
          <div className="brand-mark" aria-hidden="true">B</div>
          <div><strong>Brezo Logística S.A.</strong><span>SSO corporativo · Demo</span></div>
        </div>
        <div className="login-heading">
          <p className="eyebrow">Acceso corporativo</p>
          <h1 id="login-title">Brezo Workspace</h1>
          <p>Plataforma interna de compras y contratos.</p>
        </div>
        {error ? <div className="feedback feedback-validation" role="alert">{error}</div> : null}
        <form className="login-form" onSubmit={handleSubmit}>
          <label htmlFor="email">Correo electrónico corporativo</label>
          <input id="email" onChange={(event) => setEmail(event.target.value)} type="email" value={email} />
          <label htmlFor="password">Contraseña</label>
          <input id="password" onChange={(event) => setPassword(event.target.value)} type="password" value={password} />
          <label htmlFor="demo-role">Perfil de demostración</label>
          <select id="demo-role" onChange={(event) => setRole(event.target.value as DemoRole)} value={role}>
            <option value="solicitante">Solicitante</option>
            <option value="comprador">Comprador</option>
            <option value="legal">Legal</option>
          </select>
          <button className="button button-primary login-submit" type="submit">Entrar en modo demo</button>
        </form>
        <p className="login-footnote">La autenticación real se conectará en una fase posterior.</p>
      </section>
    </main>
  )
}
