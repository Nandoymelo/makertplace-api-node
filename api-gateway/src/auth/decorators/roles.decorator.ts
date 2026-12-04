import { SetMetadata } from '@nestjs/common'

export const ROLES_KEY = 'roles'

// Restringe uma rota (ou controller) aos papéis informados.
// Uso: @Roles('admin') ou @Roles('admin', 'seller')
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles)
