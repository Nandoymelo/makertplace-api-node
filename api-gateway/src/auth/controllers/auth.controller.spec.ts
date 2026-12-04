import { Test, TestingModule } from '@nestjs/testing'
import { AuthService } from '../service/auth.service.js'
import { AuthController } from './auth.controller.js'

describe('AuthController', () => {
  let controller: AuthController
  const authService = { login: vi.fn(), register: vi.fn() }

  beforeEach(async () => {
    vi.clearAllMocks()

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authService }],
    }).compile()

    controller = module.get<AuthController>(AuthController)
  })

  it('should be defined', () => {
    expect(controller).toBeDefined()
  })

  it('delegates login to the auth service', async () => {
    const dto = { email: 'user@email.com', password: 'secret' }
    authService.login.mockResolvedValue({ accessToken: 'token' })

    await expect(controller.login(dto)).resolves.toEqual({
      accessToken: 'token',
    })
    expect(authService.login).toHaveBeenCalledWith(dto)
  })

  it('delegates register to the auth service', async () => {
    const dto = {
      name: 'Fernando',
      email: 'user@email.com',
      password: 'password123',
    }
    authService.register.mockResolvedValue({ id: '1' })

    await expect(controller.register(dto)).resolves.toEqual({ id: '1' })
    expect(authService.register).toHaveBeenCalledWith(dto)
  })
})
