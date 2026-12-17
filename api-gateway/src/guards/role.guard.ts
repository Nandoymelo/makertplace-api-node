import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { Request } from 'express'
import { ROLES_KEY } from '../auth/decorators/roles.decorator.js'
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface.js'

// Precisa rodar depois do JwtAuthGuard (ou SessionGuard), que preenche request.user
@Injectable()
export class RoleGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    )

    // Rota sem @Roles(): qualquer usuário autenticado passa
    if (!requiredRoles?.length) {
      return true
    }

    const { user } = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthenticatedUser }>()

    if (!user?.role) {
      throw new ForbiddenException('User role not found')
    }

    if (!requiredRoles.includes(user.role)) {
      throw new ForbiddenException(
        `Access denied. Required roles: ${requiredRoles.join(', ')}`,
      )
    }

    return true
  }
}
