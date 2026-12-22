import { HttpModule } from '@nestjs/axios'
import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { gatewayConfig } from '../../config/gateway.config.js'
import { CircuitBreakerModule } from '../circuit-breaker/circuit-breaker.module.js'
import { HealthCheckService } from './health-check.service.js'

@Module({
  imports: [
    HttpModule,
    CircuitBreakerModule,
    ConfigModule.forFeature(gatewayConfig),
  ],
  providers: [HealthCheckService],
  exports: [HealthCheckService],
})
export class HealthCheckModule {}
