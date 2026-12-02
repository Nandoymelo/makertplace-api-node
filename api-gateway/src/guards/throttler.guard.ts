import { Injectable } from '@nestjs/common'
import { ThrottlerGuard } from '@nestjs/throttler'

export interface TrackedRequest {
  ip?: string
  headers: Record<string, string | string[] | undefined>
}

@Injectable()
export class CustomThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: TrackedRequest): Promise<string> {
    return [req.ip ?? 'unknown', req.headers['user-agent'] ?? 'unknown'].join(
      '-',
    )
  }
}
