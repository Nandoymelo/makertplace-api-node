import { HttpService } from '@nestjs/axios'
import {
  BadGatewayException,
  GatewayTimeoutException,
  HttpException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common'
import { type ConfigType } from '@nestjs/config'
import { isAxiosError, type Method } from 'axios'
import { firstValueFrom } from 'rxjs'
import { gatewayConfig } from '../../config/gateway.config.js'
import { CircuitBreakerService } from '../../common/circuit-breaker/circuit-breaker.service.js'
import { CacheFallbackService } from '../../common/fallback/cache.fallback.js'
import { DefaultFallbackService } from '../../common/fallback/default.fallback.js'
import { RetryService } from '../../common/retry/retry.service.js'
import { TimeoutService } from '../../common/timeout/timeout.service.js'

// Nomes dos serviços disponíveis na configuração do gateway.
export type ServiceName = keyof ConfigType<typeof gatewayConfig>

// Dados do usuário propagados para o serviço de destino.
export interface UserInfo {
  userId: string
  email: string
  role: string
}

@Injectable()
export class ProxyService {
  private readonly logger = new Logger(ProxyService.name)

  // Dependências de HTTP, configuração e resiliência usadas pelo proxy.
  constructor(
    private readonly httpService: HttpService,
    @Inject(gatewayConfig.KEY)
    private readonly serviceConfig: ConfigType<typeof gatewayConfig>,
    private readonly circuitBreakerService: CircuitBreakerService,
    private readonly cacheFallbackService: CacheFallbackService,
    private readonly defaultFallbackService: DefaultFallbackService,
    private readonly retryService: RetryService,
    private readonly timeoutService: TimeoutService,
  ) {}

  // Encaminha a requisição ao serviço, com retry, timeout, circuit breaker e fallback.
  async proxyRequest<T = unknown>(
    serviceName: ServiceName,
    method: Method,
    path: string,
    data?: unknown,
    headers?: Record<string, string>,
    userInfo?: UserInfo,
  ): Promise<T> {
    // Resolve a URL base e o timeout configurados para o serviço solicitado.
    const service = this.serviceConfig[serviceName]
    const url = `${service.url}${path}`

    this.logger.log(`Proxying ${method} request to ${serviceName}: ${url}`)
    // Define a resposta alternativa caso o circuito esteja aberto ou a chamada falhe.
    const fallback = this.createServiceFallback<T>(serviceName, method, path)

    // Camadas de proteção executadas em sequência: circuito, tentativas e timeout.
    return this.circuitBreakerService.executeWithCircuitBreaker(
      async () => {
        return await this.retryService.executeWithExponentialBackoff(
          async () => {
            return await this.timeoutService.executeWithCustomTimeout(
              async () => {
                // Encaminha os headers recebidos e acrescenta a identidade do usuário.
                const enhancedHeaders = {
                  ...headers,
                  'x-user-id': userInfo?.userId,
                  'x-user-email': userInfo?.email,
                  'x-user-role': userInfo?.role,
                }

                // Converte o Observable do HttpService em uma Promise aguardável.
                const response = await firstValueFrom(
                  this.httpService.request<T>({
                    method: method.toLowerCase() as Method,
                    url,
                    data,
                    headers: enhancedHeaders,
                    timeout: service.timeout,
                  }),
                )

                // Guarda respostas GET para que possam ser usadas pelo fallback de cache.
                if (method.toLowerCase() === 'get') {
                  this.cacheFallbackService.setCachedData(
                    `${serviceName}-${path}`,
                    response.data,
                  )
                }

                return response.data
              },
              service.timeout,
            )
          },
          4,
        )
      },
      `proxy-${serviceName}`,
      { failureThreshold: 3, timeout: 30000, resetTimeout: 30000 },
      fallback,
    )
  }

  // Consulta o endpoint /health do serviço e transforma falhas em status unhealthy.
  async getServiceHealth(serviceName: ServiceName) {
    try {
      const service = this.serviceConfig[serviceName]

      const response = await firstValueFrom(
        this.httpService.get(`${service.url}/health`, {
          timeout: 3000,
        }),
      )

      return { status: 'healthy', data: response.data }
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error instanceof Error ? error.message : String(error),
      }
    }
  }

  // Escolhe o fallback conforme o serviço, método HTTP e caminho solicitado.
  private createServiceFallback<T>(
    serviceName: string,
    method: string,
    path: string,
  ): () => Promise<T> {
    switch (serviceName) {
      case 'users':
        // Login retorna erro explícito; as demais rotas de usuários também usam fallback de erro.
        if (path.includes('/auth/login')) {
          return this.defaultFallbackService.createErrorFallback(
            'users',
            'Authentication service unavailable',
          )
        }

        return this.defaultFallbackService.createErrorFallback(
          'users',
          'User service unavailable',
        )
      case 'products':
        // Leituras de produtos podem usar cache ou uma lista vazia como resposta padrão.
        if (method.toLowerCase() === 'get') {
          return this.cacheFallbackService.createCacheFallback(
            `products-${path}`,
            { products: [], total: 0, page: 1, limit: 10 } as T,
          )
        }

        return this.defaultFallbackService.createErrorFallback(
          'products',
          'Product service unavailable',
        )
      case 'checkout':
      case 'payments':
        // Operações de checkout e pagamento falham com mensagem específica do serviço.
        return this.defaultFallbackService.createErrorFallback(
          serviceName,
          `${serviceName} service unavailable`,
        )
      default:
        return this.defaultFallbackService.createErrorFallback(
          serviceName,
          'Service unavailable',
        )
    }
  }

  // Converte erros Axios em exceções HTTP apropriadas (método disponível para uso interno).
  private toHttpException(
    serviceName: ServiceName,
    error: unknown,
  ): HttpException {
    if (isAxiosError(error)) {
      // O serviço respondeu com erro: repassa o status e o corpo originais.
      if (error.response) {
        const { status, data } = error.response
        return new HttpException(data || error.message, status)
      }
      if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        return new GatewayTimeoutException(`Service ${serviceName} timed out`)
      }
    }
    return new BadGatewayException(`Service ${serviceName} is unavailable`)
  }
}
