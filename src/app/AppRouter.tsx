import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { AssistantPage } from '../pages/AssistantPage'
import { ContractDetailPage } from '../pages/ContractDetailPage'
import { DocumentDetailPage } from '../pages/DocumentDetailPage'
import { ContractsPage } from '../pages/ContractsPage'
import { DashboardPage } from '../pages/DashboardPage'
import { LoginPage } from '../pages/LoginPage'
import { FirstAccessPage } from '../pages/FirstAccessPage'
import { PolicyPage } from '../pages/PolicyPage'
import { RequestsPage } from '../pages/RequestsPage'
import { ContractUploadPage } from '../components/ContractUploadPage'
import { useAuthStore } from '../stores/auth-store'

export function AppRouter() {
  return <Routes><Route element={<LoginRoute />} path="/login" /><Route element={<FirstAccessRoute />} path="/cambiar-password" /><Route element={<ProtectedRoutes />}><Route element={<AppShell />}><Route element={<DashboardPage />} index /><Route element={<ContractsPage />} path="contratos" /><Route element={<ContractUploadPage />} path="contratos/nuevo" /><Route element={<ContractDetailPage />} path="contratos/:contractId" /><Route element={<DocumentDetailPage />} path="documentos/:documentId" /><Route element={<PolicyPage />} path="politica-compras" /><Route element={<AssistantPage mode="consult" />} path="intelligence/consultar" /><Route element={<AssistantPage mode="manage" />} path="intelligence/gestionar" /><Route element={<RequestsPage />} path="solicitudes" /></Route></Route><Route element={<Navigate replace to="/" />} path="*" /></Routes>
}

function LoginRoute() {
  const { status, user } = useAuthStore()
  if (status !== 'authenticated') return <LoginPage />
  return <Navigate replace to={user?.firstAccess ? '/cambiar-password' : '/'} />
}

function FirstAccessRoute() {
  const { status, user } = useAuthStore()
  if (status !== 'authenticated') return <Navigate replace to="/login" />
  return user?.firstAccess ? <FirstAccessPage /> : <Navigate replace to="/" />
}

function ProtectedRoutes() {
  const { status, user } = useAuthStore()
  if (status !== 'authenticated') return <Navigate replace to="/login" />
  return user?.firstAccess ? <Navigate replace to="/cambiar-password" /> : <Outlet />
}
