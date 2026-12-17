export enum CircuitBreakerStateEnum {
  CLOSE = 'CLOSED', // operação normal
  OPEN = 'OPEN', // bloqueia as chamadas
  HALF_OPEN = 'HALF_OPEN', // deixa passar uma chamada de teste
}

export interface CircuitBreakerOptions {
  /** Falhas consecutivas até abrir o circuito */
  failureThreshold: number
  /** Tempo (ms) aberto antes de tentar uma chamada de teste */
  resetTimeout: number
  timeout: number
}

export interface CircuitBreakerState {
  state: CircuitBreakerStateEnum
  failureCount: number
  lastFailureTime: number
  nextAttemptTime: number
}

export interface CircuitBreakerResult<T> {
  success: boolean
  data?: T
  error?: Error
  fromCache?: boolean
}
