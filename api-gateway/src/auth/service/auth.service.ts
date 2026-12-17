import { HttpService } from '@nestjs/axios'
import {
  BadGatewayException,
  HttpException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { type ConfigType } from '@nestjs/config'
import { JwtService } from '@nestjs/jwt'
import { isAxiosError } from 'axios'
import { firstValueFrom } from 'rxjs'
import { gatewayConfig } from '../../config/gateway.config.js'
import type { LoginDto } from '../dto/login.dto.js'
import type { RegisterDto } from '../dto/register.dto.js'
import type { AuthResponse } from '../interfaces/jwt-payload.interface.js'

export interface UserSession {
  valid: boolean
  user: {
    id: string
    email: string
    firstName: string
    lastName: string
    role: string
    status: string
  } | null
}

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly httpService: HttpService,
    @Inject(gatewayConfig.KEY)
    private readonly serviceConfig: ConfigType<typeof gatewayConfig>,
  ) {}

  validateJwtToken(token: string): AuthResponse {
    try {
      return this.jwtService.verify<AuthResponse>(token)
    } catch {
      throw new UnauthorizedException('Invalid JWT token')
    }
  }

  async validateSessionToken(sessionToken: string): Promise<UserSession> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<UserSession>(
          `${this.serviceConfig.users.url}/sessions/validate/${encodeURIComponent(sessionToken)}`,
          { timeout: this.serviceConfig.users.timeout },
        ),
      )

      return data
    } catch (error) {
      throw this.toException(error, 'Invalid session token')
    }
  }

  async login(loginDto: LoginDto): Promise<AuthResponse> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.post(
          `${this.serviceConfig.users.url}/login`,
          loginDto,
          { timeout: this.serviceConfig.users.timeout },
        ),
      )

      return data
    } catch (error) {
      throw this.toException(error, 'Invalid login credentials')
    }
  }

  async register(registerDto: RegisterDto): Promise<AuthResponse> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.post(
          `${this.serviceConfig.users.url}/auth/register`,
          registerDto,
          { timeout: this.serviceConfig.users.timeout },
        ),
      )

      return data
    } catch (error) {
      throw this.toException(error, 'Registration failed', true)
    }
  }

  // Serviço fora do ar vira 502; um "não" do serviço vira 401 (ou o status
  // original, no cadastro, para o cliente ver erros como e-mail já usado)
  private toException(
    error: unknown,
    message: string,
    forwardStatus = false,
  ): HttpException {
    if (isAxiosError(error) && error.response && error.response.status < 500) {
      return forwardStatus
        ? new HttpException(
            error.response.data || message,
            error.response.status,
          )
        : new UnauthorizedException(message)
    }
    return new BadGatewayException('Users service is unavailable')
  }
}
