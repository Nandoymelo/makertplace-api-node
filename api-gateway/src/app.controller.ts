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

  // Rota protegida de exemplo: exige um token JWT válido
  @Get('me')
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return user
  }
}
