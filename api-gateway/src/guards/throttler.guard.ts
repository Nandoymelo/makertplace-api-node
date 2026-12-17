import { Injectable } from '@nestjs/common'
import { ThrottlerGuard } from '@nestjs/throttler'

export interface TrackedRequest {
  ip?: string
  headers: Record<string, string | string[] | undefined>
}

@Injectable()
export class CustomThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    const { ip, headers } = req as unknown as TrackedRequest
    return [ip ?? 'unknown', headers?.['user-agent'] ?? 'unknown'].join('-')
  }
}
