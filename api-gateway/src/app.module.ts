import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common'
import { AppController } from './app.controller.js'
import { AppService } from './app.service.js'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { APP_GUARD } from '@nestjs/core'
import { ThrottlerModule } from '@nestjs/throttler'
import { CustomThrottlerGuard } from './guards/throttler.guard.js'
import { ProxyModule } from './proxy/proxy.module.js'
import { MiddlewareModule } from './middleware/middleware.module.js'
import { LoggingMiddleware } from './middleware/logging/logging.middleware.js'
import { AuthModule } from './auth/auth.module.js'
import { JwtAuthGuard } from './guards/jwt-auth.guard.js'
import { RoleGuard } from './guards/role.guard.js'
import { HealthModule } from './health/health.module.js'
import { HealthCheckModule } from './common/health/health-check.module.js'
import { FallbackModule } from './common/fallback/fallback.module.js'
import { CircuitBreakerModule } from './common/circuit-breaker/circuit-breaker.module.js'
import { TimeoutModule } from './common/timeout/timeout.module.js';
import { RetryModule } from './common/retry/retry.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => [
        {
          name: 'short',
          ttl: 1000, // 1 second
          limit: configService.get<number>('RATE_LIMIT_SHORT', 10), // 10 requests per minute
        },
        {
          name: 'medium',
          ttl: 60000, // 1 minute
          limit: configService.get<number>('RATE_LIMIT_MEDIUM', 100), // 100 requests per minute
        },
        {
          name: 'long',
          ttl: 900000, // 15 minute
          limit: configService.get<number>('RATE_LIMIT_LONG', 1000), // 1000 requests per minute
        },
      ],
      inject: [ConfigService],
    }),
    ProxyModule,
    MiddlewareModule,
    AuthModule,
    HealthCheckModule,
    HealthModule,
    FallbackModule,
    CircuitBreakerModule,
    TimeoutModule,
    RetryModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: CustomThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RoleGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggingMiddleware).forRoutes('*')
  }
}
