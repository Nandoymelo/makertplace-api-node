import {
  BadGatewayException,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common'
import type { AuthService } from '../auth/service/auth.service.js'
import { SessionGuard } from './session.guard.js'

describe('SessionGuard', () => {
  const authService = { validateSessionToken: vi.fn() }
  const guard = new SessionGuard(authService as unknown as AuthService)

  const contextFor = (request: object) =>
    ({
      switchToHttp: () => ({ getRequest: () => request }),
    }) as unknown as ExecutionContext

  beforeEach(() => vi.clearAllMocks())

  it('rejects when the header is missing', async () => {
    await expect(
      guard.canActivate(contextFor({ headers: {} })),
    ).rejects.toThrow(new UnauthorizedException('Session token required'))
  })

  it('rejects an invalid session', async () => {
    authService.validateSessionToken.mockResolvedValue({
      valid: false,
      user: null,
    })

    await expect(
      guard.canActivate(contextFor({ headers: { 'x-session-token': 'abc' } })),
    ).rejects.toThrow(new UnauthorizedException('Invalid session token'))
  })

  it('does not mask a users-service outage as 401', async () => {
    authService.validateSessionToken.mockRejectedValue(
      new BadGatewayException('Users service is unavailable'),
    )

    await expect(
      guard.canActivate(contextFor({ headers: { 'x-session-token': 'abc' } })),
    ).rejects.toThrow(BadGatewayException)
  })

  it('sets request.user in the AuthenticatedUser shape', async () => {
    authService.validateSessionToken.mockResolvedValue({
      valid: true,
      user: {
        id: '1',
        email: 'a@b.com',
        firstName: 'A',
        lastName: 'B',
        role: 'user',
        status: 'active',
      },
    })
    const request: { headers: object; user?: unknown } = {
      headers: { 'x-session-token': 'abc' },
    }

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true)
    expect(request.user).toEqual({
      userId: '1',
      email: 'a@b.com',
      role: 'user',
    })
  })
})
