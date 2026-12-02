import { SetMetadata } from '@nestjs/common'

export const IS_PUBLIC_KEY = 'isPublic'

// Libera uma rota (ou controller) da exigência de token JWT
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true)
