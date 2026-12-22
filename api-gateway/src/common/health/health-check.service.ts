import { HttpService } from '@nestjs/axios'
import { Inject, Injectable, Logger } from '@nestjs/common'
import { type ConfigType } from '@nestjs/config'
import { firstValueFrom, timeout } from 'rxjs'
import { CircuitBreakerService } from '../circuit-breaker/circuit-breaker.service.js'
import { type ServiceHealth, HealthStatus } from './health-check.interface.js'
import { gatewayConfig } from '../../config/gateway.config.js'

@Injectable()
export class HealthCheckService {
  private readonly logger = new Logger(HealthCheckService.name)
  private readonly healthCache = new Map<string, ServiceHealth>()

  constructor(
    private readonly httpService: HttpService,
    private readonly circuitBreakerService: CircuitBreakerService,
    @Inject(gatewayConfig.KEY)
    private readonly serviceConfig: ConfigType<typeof gatewayConfig>,
  ) {}

  async checkServiceHealth(
    serviceName: keyof ConfigType<typeof gatewayConfig>,
  ): Promise<ServiceHealth> {
    const service = this.serviceConfig[serviceName]
    const startTime = Date.now()

    try {
      await this.circuitBreakerService.executeWithCircuitBreaker(
        async () => {
          const response = await firstValueFrom(
            this.httpService
              .get(`${service.url}/health`, {
                timeout: service.timeout,
              })
              .pipe(timeout(service.timeout)),
          )

          return response.status
        },
        `health-${serviceName}`,
        {
          failureThreshold: 5,
          timeout: 60000,
          resetTimeout: 30000,
        },
      )

      const responseTime = Date.now() - startTime
      const serviceHealth: ServiceHealth = {
        name: serviceName,
        url: service.url,
        status: HealthStatus.HEALTHY,
        responseTime,
        lastCheck: new Date(),
      }

      this.healthCache.set(serviceName, serviceHealth)

      return serviceHealth
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      const responseTime = Date.now() - startTime
      const serviceHealth: ServiceHealth = {
        name: serviceName,
        url: service.url,
        status: HealthStatus.UNHEALTHY,
        responseTime,
        lastCheck: new Date(),
        error: message,
      }
      this.healthCache.set(serviceName, serviceHealth)
      this.logger.error(`Health check failed for ${serviceName}: ${message}`)

      return serviceHealth
    }
  }

  async checkAllServices(): Promise<ServiceHealth[]> {
    const services: (keyof ConfigType<typeof gatewayConfig>)[] = [
      'users',
      'products',
      'checkout',
      'payments',
    ]

    const healthChecks = await Promise.allSettled(
      services.map((serviceName) => this.checkServiceHealth(serviceName)),
    )

    return healthChecks.map((result, index) => {
      if (result.status === 'fulfilled') {
        return result.value
      } else {
        return {
          name: services[index],
          url: this.serviceConfig[services[index]].url,
          status: HealthStatus.UNHEALTHY,
          responseTime: 0,
          lastCheck: new Date(),
          error: result.reason?.message || 'Unknown error',
        }
      }
    })
  }

  getCachedHealth(serviceName: string): ServiceHealth | undefined {
    return this.healthCache.get(serviceName)
  }

  getAllCachedHealth(): ServiceHealth[] {
    return Array.from(this.healthCache.values())
  }
}
