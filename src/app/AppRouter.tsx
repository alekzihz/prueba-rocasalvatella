import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { AssistantPage } from '../pages/AssistantPage'
import { ContractDetailPage } from '../pages/ContractDetailPage'
import { ContractsPage } from '../pages/ContractsPage'
import { DashboardPage } from '../pages/DashboardPage'
import { LoginPage } from '../pages/LoginPage'
import { PolicyPage } from '../pages/PolicyPage'
import { RequestsPage } from '../pages/RequestsPage'
import { ContractUploadPage } from '../components/ContractUploadPage'
import { useAuthStore } from '../stores/auth-store'

export function AppRouter() {
  return <Routes><Route element={<LoginRoute />} path="/login" /><Route element={<ProtectedRoutes />}><Route element={<AppShell />}><Route element={<DashboardPage />} index /><Route element={<ContractsPage />} path="contratos" /><Route element={<ContractUploadPage />} path="contratos/nuevo" /><Route element={<ContractDetailPage />} path="contratos/:contractId" /><Route element={<PolicyPage />} path="politica-compras" /><Route element={<AssistantPage mode="consult" />} path="intelligence/consultar" /><Route element={<AssistantPage mode="manage" />} path="intelligence/gestionar" /><Route element={<RequestsPage />} path="solicitudes" /></Route></Route><Route element={<Navigate replace to="/" />} path="*" /></Routes>
}

function LoginRoute() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  return isAuthenticated ? <Navigate replace to="/" /> : <LoginPage />
}

function ProtectedRoutes() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  return isAuthenticated ? <Outlet /> : <Navigate replace to="/login" />
}
