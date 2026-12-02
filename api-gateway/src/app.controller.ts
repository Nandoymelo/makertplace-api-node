import { Controller, Get } from '@nestjs/common'
import { CurrentUser } from './auth/decorators/current-user.decorator.js'
import type { AuthenticatedUser } from './auth/interfaces/jwt-payload.interface.js'
import { Public } from './auth/decorators/public.decorator.js'
import { AppService } from './app.service.js'
import { ProxyService } from './proxy/service/proxy.service.js'

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly proxyService: ProxyService,
  ) {}

  @Public()
  @Get()
  getHello(): string {
    return this.appService.getHello()
  }

  @Public()
  @Get('health')
  async getHealth() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      services: {
        users: await this.proxyService.getServiceHealth('users'),
        products: await this.proxyService.getServiceHealth('products'),
        checkout: await this.proxyService.getServiceHealth('checkout'),
        payments: await this.proxyService.getServiceHealth('payments'),
      },
    }
  }

  // Rota protegida de exemplo: exige um token JWT válido
  @Get('me')
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return user
  }
}
