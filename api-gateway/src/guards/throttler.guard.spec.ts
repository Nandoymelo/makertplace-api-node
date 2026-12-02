import { Reflector } from '@nestjs/core'
import { ThrottlerStorage } from '@nestjs/throttler'
import { CustomThrottlerGuard, type TrackedRequest } from './throttler.guard.js'

class TestableGuard extends CustomThrottlerGuard {
  track(req: TrackedRequest) {
    return this.getTracker(req)
  }
}

describe('CustomThrottlerGuard', () => {
  const guard = new TestableGuard(
    { throttlers: [{ ttl: 60000, limit: 100 }] },
    {} as ThrottlerStorage,
    new Reflector(),
  )

  it('should track requests by ip and user agent', async () => {
    const tracker = await guard.track({
      ip: '127.0.0.1',
      headers: { 'user-agent': 'vitest' },
    })

    expect(tracker).toBe('127.0.0.1-vitest')
  })
})
