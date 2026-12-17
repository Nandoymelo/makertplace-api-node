export interface JwtPayload {
  sub: string
  email: string
  role: string
  token: string
  iat?: number
  exp?: number
}

export interface AuthenticatedUser {
  userId: string
  email: string
  role: string
}

export interface AuthResponse {
  acess_token: string
  user: {
    id: string
    email: string
    firstName: string
    lastName: string
    role: string
  }
}
