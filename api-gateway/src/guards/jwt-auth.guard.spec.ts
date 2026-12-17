import { ExecutionContext, UnauthorizedException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { JwtAuthGuard } from './jwt-auth.guard.js'

describe('JwtAuthGuard', () => {
  const context = {
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext

  it('should let public routes through without a token', () => {
    const reflector = new Reflector()
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true)

    expect(new JwtAuthGuard(reflector).canActivate(context)).toBe(true)
  })

  describe('handleRequest', () => {
    const guard = new JwtAuthGuard(new Reflector())
    const user = { userId: '1', email: 'a@b.com', role: 'user' }

    it('returns the user when authentication succeeded', () => {
      expect(guard.handleRequest(null, user, undefined)).toBe(user)
    })

    it('rethrows the strategy error', () => {
      const error = new Error('boom')
      expect(() => guard.handleRequest(error, false, undefined)).toThrow(error)
    })

    it('throws 401 with the passport reason when there is no user', () => {
      expect(() =>
        guard.handleRequest(null, false, new Error('jwt expired')),
      ).toThrow(new UnauthorizedException('jwt expired'))
    })

    it('throws a generic 401 when there is no reason', () => {
      expect(() => guard.handleRequest(null, false, undefined)).toThrow(
        UnauthorizedException,
      )
    })
  })
})
