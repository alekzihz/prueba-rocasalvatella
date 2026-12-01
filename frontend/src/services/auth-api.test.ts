import { changePassword, getAuthErrorMessage, getCurrentUser, login } from './auth-api'

describe('auth-api', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('maps the service login response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ access_token: 'token-123', token_type: 'bearer', expires_in: 2700 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await expect(login('elena@example.com', 'secret')).resolves.toEqual({
      accessToken: 'token-123',
      tokenType: 'bearer',
      expiresIn: 2700,
    })

    expect(fetch).toHaveBeenCalledWith('/api/v1/auth/login', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'elena@example.com', password: 'secret' }),
    })
  })

  it('maps the authenticated actor from /auth/me', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ empleado_id: 'EMP-01', email: 'elena@example.com', rol: 'comprador', primer_acceso: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await expect(getCurrentUser('token-123')).resolves.toEqual({
      employeeId: 'EMP-01',
      email: 'elena@example.com',
      role: 'comprador',
      firstAccess: true,
    })

    expect(fetch).toHaveBeenCalledWith('/api/v1/auth/me', {
      method: 'GET',
      headers: { Accept: 'application/json', Authorization: 'Bearer token-123' },
      body: undefined,
    })
  })

  it('translates invalid credentials without exposing service details', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 401 }))

    await expect(login('elena@example.com', 'wrong')).rejects.toMatchObject({ status: 401 })
    expect(getAuthErrorMessage(new Error('wrong'))).toBe('No se pudo iniciar sesión. Inténtalo de nuevo.')
  })

  it('sends the first-access password change with the bearer token', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }))

    await expect(changePassword('token-123', 'temporal', 'nueva')).resolves.toBeUndefined()
    expect(fetch).toHaveBeenCalledWith('/api/v1/auth/cambiar-password', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: 'Bearer token-123' },
      body: JSON.stringify({ password_actual: 'temporal', password_nueva: 'nueva' }),
    })
  })
})
