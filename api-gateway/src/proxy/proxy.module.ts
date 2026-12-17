import { HttpModule } from '@nestjs/axios'
import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { gatewayConfig } from '../config/gateway.config.js'
import { ProxyService } from './service/proxy.service.js'
import { CircuitBreakerModule } from '../common/circuit-breaker/circuit-breaker.module.js'

@Module({
  imports: [
    HttpModule,
    CircuitBreakerModule,
    ConfigModule.forFeature(gatewayConfig),
  ],
  providers: [ProxyService],
  exports: [ProxyService],
})
export class ProxyModule {}
