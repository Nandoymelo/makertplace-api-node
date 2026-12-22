import { HttpService } from '@nestjs/axios'
import { Test } from '@nestjs/testing'
import { of, throwError } from 'rxjs'
import { gatewayConfig } from '../../config/gateway.config.js'
import { CircuitBreakerService } from '../circuit-breaker/circuit-breaker.service.js'
import { HealthStatus } from './health-check.interface.js'
import { HealthCheckService } from './health-check.service.js'

describe('HealthCheckService', () => {
  let service: HealthCheckService
  const httpService = { get: vi.fn() }

  beforeEach(async () => {
    vi.resetAllMocks()
    const module = await Test.createTestingModule({
      providers: [
        HealthCheckService,
        CircuitBreakerService,
        { provide: HttpService, useValue: httpService },
        { provide: gatewayConfig.KEY, useValue: gatewayConfig() },
      ],
    }).compile()

    service = module.get(HealthCheckService)
  })

  it('reports a healthy service', async () => {
    httpService.get.mockReturnValue(of({ status: 200 }))

    await expect(service.checkServiceHealth('users')).resolves.toMatchObject({
      name: 'users',
      status: HealthStatus.HEALTHY,
    })
  })

  it('returns the real error of an unhealthy service', async () => {
    httpService.get.mockReturnValue(throwError(() => new Error('ECONNREFUSED')))

    await expect(service.checkServiceHealth('users')).resolves.toMatchObject({
      status: HealthStatus.UNHEALTHY,
      error: 'ECONNREFUSED',
    })
  })
})
