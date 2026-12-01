import type { ReactNode } from 'react'

interface PageFrameProps {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
  children: ReactNode
}

export function PageFrame({ eyebrow, title, description, actions, children }: PageFrameProps) {
  return (
    <div className="content-page">
      <header className="content-page-header">
        <div>
          {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
          <h1>{title}</h1>
          {description ? <p className="content-page-description">{description}</p> : null}
        </div>
        {actions ? <div className="content-page-actions">{actions}</div> : null}
      </header>
      {children}
    </div>
  )
}

export function DemoNotice({ children = 'Datos de demostración · Servicio no conectado' }: { children?: ReactNode }) {
  return <div className="demo-notice" role="status">{children}</div>
}
