import { HttpService } from '@nestjs/axios';
import {
  BadGatewayException,
  GatewayTimeoutException,
  HttpException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { isAxiosError, type Method } from 'axios';
import { firstValueFrom } from 'rxjs';
import { gatewayConfig } from '../../config/gateway.config.js';

export type ServiceName = keyof ConfigType<typeof gatewayConfig>;

export interface UserInfo {
  userId: string;
  email: string;
  role: string;
}

@Injectable()
export class ProxyService {
  private readonly logger = new Logger(ProxyService.name);

  constructor(
    private readonly httpService: HttpService,
    @Inject(gatewayConfig.KEY)
    private readonly serviceConfig: ConfigType<typeof gatewayConfig>,
  ) {}

  async proxyRequest<T = unknown>(
    serviceName: ServiceName,
    method: Method,
    path: string,
    data?: unknown,
    headers?: Record<string, string>,
    userInfo?: UserInfo,
  ): Promise<T> {
    const service = this.serviceConfig[serviceName];
    const url = `${service.url}${path}`;

    this.logger.log(`Proxying ${method} request to ${serviceName}: ${url}`);

    try {
      const enhancedHeaders = {
        ...headers,
        'x-user-id': userInfo?.userId,
        'x-user-email': userInfo?.email,
        'x-user-role': userInfo?.role,
      };

      const response = await firstValueFrom(
        this.httpService.request<T>({
          method,
          url,
          data,
          headers: enhancedHeaders,
          timeout: service.timeout,
        }),
      );

      return response.data;
    } catch (error) {
      this.logger.error(
        `Error proxying ${method} request to ${serviceName}: ${url}`,
      );
      throw this.toHttpException(serviceName, error);
    }
  }

  async getServiceHealth(serviceName: ServiceName) {
    try {
      const service = this.serviceConfig[serviceName];

      const response = await firstValueFrom(
        this.httpService.get(`${service.url}/health`, {
          timeout: 3000,
        }),
      );

      return { status: 'healthy', data: response.data };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  private toHttpException(
    serviceName: ServiceName,
    error: unknown,
  ): HttpException {
    if (isAxiosError(error)) {
      // O serviço respondeu com erro: repassa o status e o corpo originais
      if (error.response) {
        const { status, data } = error.response;
        return new HttpException(data || error.message, status);
      }
      if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        return new GatewayTimeoutException(`Service ${serviceName} timed out`);
      }
    }
    return new BadGatewayException(`Service ${serviceName} is unavailable`);
  }
}
