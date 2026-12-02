import { HttpService } from '@nestjs/axios'
import { JwtService } from '@nestjs/jwt'
import { Test, TestingModule } from '@nestjs/testing'
import { AxiosError } from 'axios'
import { of, throwError } from 'rxjs'
import { gatewayConfig } from '../../config/gateway.config.js'
import { AuthService } from './auth.service.js'

const usersUrl = gatewayConfig().users.url

const axiosFailure = (status?: number) =>
  new AxiosError(
    'failed',
    'ERR',
    undefined,
    {},
    status ? ({ status, data: { message: 'upstream' } } as never) : undefined,
  )

describe('AuthService', () => {
  let service: AuthService
  const httpService = { get: vi.fn(), post: vi.fn() }
  const jwtService = { verify: vi.fn() }

  beforeEach(async () => {
    vi.resetAllMocks()
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: HttpService, useValue: httpService },
        { provide: JwtService, useValue: jwtService },
        { provide: gatewayConfig.KEY, useValue: gatewayConfig() },
      ],
    }).compile()

    service = module.get<AuthService>(AuthService)
  })

  describe('validateJwtToken', () => {
    it('should return the payload of a valid token', () => {
      const payload = { sub: '1', email: 'ana@example.com', role: 'admin' }
      jwtService.verify.mockReturnValue(payload)

      expect(service.validateJwtToken('jwt')).toBe(payload)
    })

    it('should throw 401 for an invalid token', () => {
      jwtService.verify.mockImplementation(() => {
        throw new Error('jwt expired')
      })

      expect(() => service.validateJwtToken('jwt')).toThrow('Invalid JWT token')
    })
  })

  describe('validateSessionToken', () => {
    it('should return the session and encode the token in the URL', async () => {
      const session = { valid: true, user: null }
      httpService.get.mockReturnValue(of({ data: session }))

      await expect(service.validateSessionToken('a/b')).resolves.toBe(session)
      expect(httpService.get).toHaveBeenCalledWith(
        `${usersUrl}/sessions/validate/a%2Fb`,
        { timeout: 10000 },
      )
    })

    it('should throw 401 when the session is rejected', async () => {
      httpService.get.mockReturnValue(throwError(() => axiosFailure(404)))

      await expect(service.validateSessionToken('x')).rejects.toMatchObject({
        status: 401,
      })
    })

    it('should throw 502 when the users service is down', async () => {
      httpService.get.mockReturnValue(throwError(() => axiosFailure()))

      await expect(service.validateSessionToken('x')).rejects.toMatchObject({
        status: 502,
      })
    })
  })

  describe('login', () => {
    const dto = { email: 'ana@example.com', password: '12345678' }

    it('should return the users service response', async () => {
      httpService.post.mockReturnValue(of({ data: { accessToken: 't' } }))

      await expect(service.login(dto)).resolves.toEqual({ accessToken: 't' })
      expect(httpService.post).toHaveBeenCalledWith(`${usersUrl}/login`, dto, {
        timeout: 10000,
      })
    })

    it('should throw 401 for invalid credentials', async () => {
      httpService.post.mockReturnValue(throwError(() => axiosFailure(401)))

      await expect(service.login(dto)).rejects.toMatchObject({ status: 401 })
    })
  })

  describe('register', () => {
    const dto = { name: 'Ana', email: 'ana@example.com', password: '12345678' }

    it('should post to the users service', async () => {
      httpService.post.mockReturnValue(of({ data: { id: '1' } }))

      await expect(service.register(dto)).resolves.toEqual({ id: '1' })
      expect(httpService.post).toHaveBeenCalledWith(
        `${usersUrl}/auth/register`,
        dto,
        { timeout: 10000 },
      )
    })

    it('should forward the upstream status, e.g. email already used', async () => {
      httpService.post.mockReturnValue(throwError(() => axiosFailure(409)))

      await expect(service.register(dto)).rejects.toMatchObject({ status: 409 })
    })
  })
})
