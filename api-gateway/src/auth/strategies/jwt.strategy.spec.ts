import { UnauthorizedException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtStrategy } from './jwt.strategy.js'

describe('JwtStrategy', () => {
  const configService = {
    getOrThrow: vi.fn().mockReturnValue('test-secret'),
  } as unknown as ConfigService
  const strategy = new JwtStrategy(configService)

  it('should map the payload to the authenticated user', () => {
    expect(
      strategy.validate({ sub: '1', email: 'ana@example.com', role: 'admin' }),
    ).toEqual({ userId: '1', email: 'ana@example.com', role: 'admin' })
  })

  it('should reject an empty payload', () => {
    expect(() => strategy.validate(undefined as never)).toThrow(
      UnauthorizedException,
    )
  })
})
