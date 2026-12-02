import { Module } from '@nestjs/common'
import { LoggingMiddleware } from './logging/logging.middleware.js'

@Module({
  providers: [LoggingMiddleware],
})
export class MiddlewareModule {}
