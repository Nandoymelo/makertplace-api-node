import { CircuitBreakerStateEnum } from './circuit-breaker.interface.js'
import { CircuitBreakerService } from './circuit-breaker.service.js'

describe('CircuitBreakerService', () => {
  const options = { failureThreshold: 2, resetTimeout: 1000, timeout: 5000 }
  const fail = () => Promise.reject(new Error('boom'))
  const ok = () => Promise.resolve('ok')
  let service: CircuitBreakerService

  const open = async () => {
    await expect(
      service.executeWithCircuitBreaker(fail, 'users', options),
    ).rejects.toThrow()
    await expect(
      service.executeWithCircuitBreaker(fail, 'users', options),
    ).rejects.toThrow()
  }

  beforeEach(() => {
    vi.useFakeTimers()
    service = new CircuitBreakerService()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('opens after the threshold and blocks calls', async () => {
    await open()
    const operation = vi.fn(ok)

    await expect(
      service.executeWithCircuitBreaker(operation, 'users', options),
    ).rejects.toThrow('Circuit breaker OPEN')
    expect(operation).not.toHaveBeenCalled()
  })

  it('returns the fallback while open', async () => {
    await open()

    await expect(
      service.executeWithCircuitBreaker(
        ok,
        'users',
        options,
        async () => 'cached',
      ),
    ).resolves.toBe('cached')
  })

  it('closes after a successful trial', async () => {
    await open()
    vi.advanceTimersByTime(1000)

    await expect(
      service.executeWithCircuitBreaker(ok, 'users', options),
    ).resolves.toBe('ok')
    expect(service.getCircuitState('users')?.state).toBe(
      CircuitBreakerStateEnum.CLOSE,
    )
  })

  it('reopens when the trial fails', async () => {
    await open()
    vi.advanceTimersByTime(1000)

    await expect(
      service.executeWithCircuitBreaker(fail, 'users', options),
    ).rejects.toThrow()
    expect(service.getCircuitState('users')?.state).toBe(
      CircuitBreakerStateEnum.OPEN,
    )
  })
})
