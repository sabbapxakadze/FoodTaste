import { Body, Controller, HttpCode, HttpStatus, Ip, Post } from '@nestjs/common';
import {
  completeRegistrationRequestSchema,
  registerRequestSchema,
  type CompleteRegistrationRequest,
  type CompleteRegistrationResponse,
  type RegisterRequest,
  type RegisterResponse,
} from '@foodtaste/contracts';
import { ZodPipe } from '../../common/zod.pipe.js';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  async register(
    @Body(new ZodPipe(registerRequestSchema)) body: RegisterRequest,
    @Ip() ip: string,
  ): Promise<RegisterResponse> {
    await this.auth.requestRegistration(body, ip);
    return { status: 'check_email' };
  }

  @Post('register/complete')
  async complete(
    @Body(new ZodPipe(completeRegistrationRequestSchema)) body: CompleteRegistrationRequest,
    @Ip() ip: string,
  ): Promise<CompleteRegistrationResponse> {
    await this.auth.completeRegistration(body, ip);
    return { status: 'created' };
  }
}
