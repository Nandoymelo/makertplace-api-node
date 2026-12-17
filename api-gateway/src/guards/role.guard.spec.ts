import { ExecutionContext, ForbiddenException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { RoleGuard } from './role.guard.js'

describe('RoleGuard', () => {
  const reflector = new Reflector()
  const guard = new RoleGuard(reflector)

  const contextFor = (user?: object) =>
    ({
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    }) as unknown as ExecutionContext

  const requireRoles = (roles?: string[]) =>
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(roles)

  it('lets the request through when the route has no @Roles()', () => {
    requireRoles(undefined)

    expect(guard.canActivate(contextFor({ role: 'user' }))).toBe(true)
  })

  it('allows a user with one of the required roles', () => {
    requireRoles(['admin', 'seller'])

    expect(guard.canActivate(contextFor({ role: 'seller' }))).toBe(true)
  })

  it('forbids a user without the required role', () => {
    requireRoles(['admin'])

    expect(() => guard.canActivate(contextFor({ role: 'user' }))).toThrow(
      new ForbiddenException('Access denied. Required roles: admin'),
    )
  })

  it('forbids when there is no user or role on the request', () => {
    requireRoles(['admin'])

    expect(() => guard.canActivate(contextFor(undefined))).toThrow(
      ForbiddenException,
    )
    expect(() => guard.canActivate(contextFor({}))).toThrow(ForbiddenException)
  })
})
