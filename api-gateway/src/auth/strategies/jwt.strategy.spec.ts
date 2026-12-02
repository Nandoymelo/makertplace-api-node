import { ConfigService } from '@nestjs/config'
import { JwtStrategy } from './jwt.strategy.js'

describe('JwtStrategy', () => {
  const configService = {
    getOrThrow: vi.fn().mockReturnValue('test-secret'),
  } as unknown as ConfigService

  it('should map the token payload to the authenticated user', () => {
    const strategy = new JwtStrategy(configService)

    expect(
      strategy.validate({ sub: '1', email: 'ana@example.com', role: 'admin' }),
    ).toEqual({ userId: '1', email: 'ana@example.com', role: 'admin' })
  })
})
