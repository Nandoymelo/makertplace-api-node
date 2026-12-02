import { Injectable, Logger, NestMiddleware } from '@nestjs/common'
import type { NextFunction, Request, Response } from 'express'

@Injectable()
export class LoggingMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP')

  use(req: Request, res: Response, next: NextFunction) {
    const { method, ip } = req
    // Sem a query string, para não gravar tokens ou dados sensíveis nos logs
    const path = req.originalUrl.split('?')[0]
    const userAgent = req.get('User-Agent') || ''
    const startTime = Date.now()

    this.logger.log(
      `Incoming Request: ${method} ${path} - IP: ${ip} - User-Agent: ${userAgent}`,
    )

    res.on('finish', () => {
      const { statusCode } = res
      const contentLength = res.get('Content-Length')
      const duration = Date.now() - startTime

      this.logger.log(
        `Outgoing Response: ${method} ${path} - ${statusCode} - ${contentLength || 0}b - ${duration}ms`,
      )

      if (statusCode >= 400) {
        this.logger.error(
          `Error Response: ${method} ${path} - ${statusCode} - ${duration}ms`,
        )
      }
    })

    // Log de erros
    res.on('error', (error: Error) => {
      this.logger.error(`Response Error: ${method} ${path} - ${error.message}`)
    })

    // Log de timeout
    req.on('timeout', () => {
      this.logger.warn(
        `Request Timeout: ${method} ${path} - ${Date.now() - startTime}ms`,
      )
    })

    next()
  }
}
