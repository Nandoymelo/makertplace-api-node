import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import type { Request } from 'express'
import { AuthService } from '../auth/service/auth.service.js'

// Autentica por token de sessão opaco (header `x-session-token`), validado no
// users-service. Alternativa ao JWT: use com @Public() para pular o guard global.
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>()

    const sessionToken = request.headers['x-session-token']

    if (typeof sessionToken !== 'string' || !sessionToken) {
      throw new UnauthorizedException('Session token required')
    }

    // Se o users-service cair, validateSessionToken já lança 502; não mascarar
    // como 401 para o cliente não achar que a sessão é que é inválida
    const session = await this.authService.validateSessionToken(sessionToken)

    if (!session.valid || !session.user) {
      throw new UnauthorizedException('Invalid session token')
    }

    // Mesmo formato do JwtStrategy, para @CurrentUser() funcionar nos dois
    request.user = {
      userId: session.user.id,
      email: session.user.email,
      role: session.user.role,
    }

    return true
  }
}
