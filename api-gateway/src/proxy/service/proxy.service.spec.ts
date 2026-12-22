import { HttpService } from '@nestjs/axios'
import { Test, TestingModule } from '@nestjs/testing'
import { AxiosError } from 'axios'
import { of, throwError } from 'rxjs'
import { CircuitBreakerService } from '../../common/circuit-breaker/circuit-breaker.service.js'
import { CacheFallbackService } from '../../common/fallback/cache.fallback.js'
import { DefaultFallbackService } from '../../common/fallback/default.fallback.js'
import { RetryService } from '../../common/retry/retry.service.js'
import { TimeoutService } from '../../common/timeout/timeout.service.js'
import { gatewayConfig } from '../../config/gateway.config.js'
import { ProxyService } from './proxy.service.js'

describe('ProxyService', () => {
  let service: ProxyService
  const httpService = { request: vi.fn(), get: vi.fn() }

  beforeEach(async () => {
    vi.resetAllMocks()
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProxyService,
        { provide: HttpService, useValue: httpService },
        { provide: gatewayConfig.KEY, useValue: gatewayConfig() },
        CircuitBreakerService,
        CacheFallbackService,
        DefaultFallbackService,
        RetryService,
        TimeoutService,
      ],
    }).compile()

    service = module.get<ProxyService>(ProxyService)
    // Sem espera real entre as tentativas
    vi.spyOn(module.get(RetryService) as any, 'delay').mockResolvedValue(
      undefined,
    )
  })

  it('should forward the request and return the response data', async () => {
    httpService.request.mockReturnValue(of({ data: { id: 1 } }))

    await expect(
      service.proxyRequest(
        'users',
        'POST',
        '/users',
        { name: 'Ana' },
        { authorization: 'Bearer token' },
        { userId: '1', email: 'ana@example.com', role: 'admin' },
      ),
    ).resolves.toEqual({ id: 1 })
    expect(httpService.request).toHaveBeenCalledWith({
      method: 'post',
      url: `${gatewayConfig().users.url}/users`,
      data: { name: 'Ana' },
      headers: {
        authorization: 'Bearer token',
        'x-user-id': '1',
        'x-user-email': 'ana@example.com',
        'x-user-role': 'admin',
      },
      timeout: 10000,
    })
  })

  it('should drop client identity headers without user info', async () => {
    httpService.request.mockReturnValue(of({ data: {} }))

    await service.proxyRequest('users', 'GET', '/users', undefined, {
      'x-user-role': 'admin',
    })

    const [{ headers }] = httpService.request.mock.calls[0]
    expect(headers['x-user-role']).toBeUndefined()
  })

  it.each([
    [new AxiosError('x', 'ERR', undefined, {}, { status: 404 } as never), 404],
    [new AxiosError('x', 'ECONNABORTED'), 504],
    [new AxiosError('x', 'ECONNREFUSED'), 502],
  ])('should map upstream errors to HTTP status', async (error, status) => {
    httpService.request.mockReturnValue(throwError(() => error))

    await expect(
      service.proxyRequest('users', 'GET', '/users'),
    ).rejects.toMatchObject({ status })
  })

  it('should retry four times before giving up', async () => {
    httpService.request.mockReturnValue(
      throwError(() => new AxiosError('x', 'ECONNREFUSED')),
    )

    await expect(
      service.proxyRequest('users', 'GET', '/users'),
    ).rejects.toThrow()
    expect(httpService.request).toHaveBeenCalledTimes(5)
  })

  it('should report a healthy service', async () => {
    httpService.get.mockReturnValue(of({ data: { uptime: 1 } }))

    await expect(service.getServiceHealth('products')).resolves.toMatchObject({
      status: 'healthy',
      data: { uptime: 1 },
    })
  })

  it('should report an unhealthy service', async () => {
    httpService.get.mockReturnValue(throwError(() => new Error('down')))

    await expect(service.getServiceHealth('products')).resolves.toMatchObject({
      status: 'unhealthy',
      error: 'down',
    })
  })
})
