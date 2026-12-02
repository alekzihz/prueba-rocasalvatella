import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { AssistantPage } from '../pages/AssistantPage'
import { DocumentDetailPage } from '../pages/DocumentDetailPage'
import { ContractsPage } from '../pages/ContractsPage'
import { DashboardPage } from '../pages/DashboardPage'
import { LoginPage } from '../pages/LoginPage'
import { FirstAccessPage } from '../pages/FirstAccessPage'
import { PolicyPage } from '../pages/PolicyPage'
import { ProcurementAgentPage } from '../pages/ProcurementAgentPage'
import { RequestsPage } from '../pages/RequestsPage'
import { ErpOverviewPage } from '../pages/ErpOverviewPage'
import { ContractUploadPage } from '../components/ContractUploadPage'
import { useAuthStore } from '../stores/auth-store'

export function AppRouter() {
  return <Routes><Route element={<LoginRoute />} path="/login" /><Route element={<FirstAccessRoute />} path="/cambiar-password" /><Route element={<ProtectedRoutes />}><Route element={<AppShell />}><Route element={<DashboardPage />} index /><Route element={<ContractsPage />} path="contratos" /><Route element={<ContractUploadPage />} path="contratos/nuevo" /><Route element={<DocumentDetailPage />} path="contratos/:contractId" /><Route element={<DocumentDetailPage />} path="documentos/:documentId" /><Route element={<PolicyPage />} path="politica-compras" /><Route element={<AssistantPage mode="consult" />} path="intelligence/consultar" /><Route element={<ProcurementAgentPage />} path="intelligence/gestionar" /><Route element={<RequestsPage />} path="solicitudes" /><Route element={<ResponsibleErpRoute />}><Route element={<ErpOverviewPage />} path="erp" /></Route></Route></Route><Route element={<Navigate replace to="/" />} path="*" /></Routes>
}

function ResponsibleErpRoute() {
  const user = useAuthStore((state) => state.user)
  return user?.role === 'responsable' ? <Outlet /> : <Navigate replace to="/" />
}

function LoginRoute() {
  const { status, user } = useAuthStore()
  if (status === 'restoring') return <SessionRestoringPage />
  if (status !== 'authenticated') return <LoginPage />
  return <Navigate replace to={user?.firstAccess ? '/cambiar-password' : '/'} />
}

function FirstAccessRoute() {
  const { status, user } = useAuthStore()
  if (status === 'restoring') return <SessionRestoringPage />
  if (status !== 'authenticated') return <Navigate replace to="/login" />
  return user?.firstAccess ? <FirstAccessPage /> : <Navigate replace to="/" />
}

function ProtectedRoutes() {
  const { status, user } = useAuthStore()
  if (status === 'restoring') return <SessionRestoringPage />
  if (status !== 'authenticated') return <Navigate replace to="/login" />
  return user?.firstAccess ? <Navigate replace to="/cambiar-password" /> : <Outlet />
}

function SessionRestoringPage() {
  return (
    <main className="login-page">
      <section aria-live="polite" className="login-card">
        <p className="eyebrow">Sesión</p>
        <h1>Comprobando sesión…</h1>
        <p>Estamos validando tu sesión con el servicio de acceso.</p>
      </section>
    </main>
  )
}
