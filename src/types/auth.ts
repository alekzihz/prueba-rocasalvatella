export interface AuthUser {
  employeeId: string
  email: string
  role: string
}

export interface LoginResponse {
  accessToken: string
  tokenType: string
  expiresIn: number | null
}
