import { BrowserRouter } from 'react-router-dom'
import { useEffect } from 'react'
import { AppRouter } from './app/AppRouter'
import { useAuthStore } from './stores/auth-store'

export default function App() {
  const restoreSession = useAuthStore((state) => state.restoreSession)

  useEffect(() => {
    void restoreSession()
  }, [restoreSession])

  return <BrowserRouter><AppRouter /></BrowserRouter>
}
