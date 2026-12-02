import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../stores/auth-store'
import { useUiStore } from '../../stores/ui-store'

const navigationItems = [
  { to: '/', label: 'Inicio', icon: '⌂', end: true },
  { to: '/contratos', label: 'Contratos', icon: '▤' },
  { to: '/politica-compras', label: 'Política de compras', icon: '◈' },
  { to: '/intelligence/consultar', label: 'Asistente IA', icon: '✦' },
  { to: '/solicitudes', label: 'Solicitudes', icon: '✓' },
]

export function AppShell() {
  const { user, signOut } = useAuthStore()
  const isSidebarCollapsed = useUiStore((state) => state.isSidebarCollapsed)
  const toggleSidebar = useUiStore((state) => state.toggleSidebar)
  const navigate = useNavigate()
  const location = useLocation()
  function handleSignOut() {
    signOut()
    navigate('/login')
  }

  return (
    <div className={`app-shell ${isSidebarCollapsed ? 'app-shell-collapsed' : ''}`}>
      <aside className="app-sidebar" aria-label="Navegación principal">
        <div>
          <div className="brand-lockup">
            <div className="brand-mark" aria-hidden="true">B</div>
            <div className="brand-copy">
              <strong>Brezo Workspace</strong>
              <span>Brezo Logística S.A.</span>
            </div>
          </div>
          <nav className="sidebar-nav">
            {[...navigationItems, ...(user?.role === 'responsable' ? [{ to: '/erp', label: 'ERP', icon: '▦' }] : [])].map((item) => (
              <NavLink
                className={({ isActive }) => `sidebar-link ${isActive ? 'sidebar-link-active' : ''}`}
                end={item.end}
                key={item.to}
                title={isSidebarCollapsed ? item.label : undefined}
                to={item.to}
              >
                <span aria-hidden="true" className="sidebar-link-icon">{item.icon}</span>
                <span className="sidebar-link-label">{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="sidebar-footer">
          <div className="erp-status"><span aria-hidden="true" className="status-dot" /> ERP · Demo</div>
          <button className="sidebar-link sidebar-toggle" onClick={toggleSidebar} type="button">
            <span aria-hidden="true" className="sidebar-link-icon">{isSidebarCollapsed ? '→' : '←'}</span>
            <span className="sidebar-link-label">{isSidebarCollapsed ? 'Expandir menú' : 'Contraer menú'}</span>
          </button>
        </div>
      </aside>

      <div className="app-main-column">
        <header className="app-topbar">
          <div className="topbar-breadcrumbs" aria-label="Ruta de navegación">
            <span>Workspace</span>
            <span aria-hidden="true">/</span>
            <span>{getSectionLabel(location.pathname)}</span>
          </div>
          <div className="topbar-user">
            <div className="topbar-user-copy">
              <strong>{user?.email ?? 'Usuario autenticado'}</strong>
              <span>{formatRole(user?.role)}</span>
            </div>
            <button aria-label="Cerrar sesión" className="button button-ghost button-small" onClick={handleSignOut} type="button">
              Salir
            </button>
          </div>
        </header>
        <main className="app-content"><Outlet /></main>
      </div>
    </div>
  )
}

function formatRole(role: string | undefined): string {
  if (!role) return 'Identidad no disponible'
  return role.charAt(0).toUpperCase() + role.slice(1)
}

function getSectionLabel(pathname: string): string {
  if (pathname.startsWith('/contratos')) return 'Contratos'
  if (pathname.startsWith('/politica')) return 'Política de compras'
  if (pathname.startsWith('/intelligence')) return 'Brezo Intelligence'
  if (pathname.startsWith('/solicitudes')) return 'Solicitudes'
  if (pathname.startsWith('/erp')) return 'ERP'
  return 'Control operativo'
}
