export interface AuthUser {
  employeeId: string
  email: string
  role: string
  firstAccess: boolean
}

export interface LoginResponse {
  accessToken: string
  tokenType: string
  expiresIn: number | null
}
