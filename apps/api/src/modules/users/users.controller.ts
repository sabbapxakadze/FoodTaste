import { Body, Controller, Get, Ip, Patch } from '@nestjs/common';
import { updateMeRequestSchema, type MeResponse, type UpdateMeRequest } from '@foodtaste/contracts';
import { CurrentUser, type SignedIn } from '../../common/auth.js';
import { ZodPipe } from '../../common/zod.pipe.js';
import { UsersService } from './users.service.js';

@Controller('me')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  me(@CurrentUser() user: SignedIn): Promise<MeResponse> {
    return this.users.me(user.userId);
  }

  @Patch()
  update(
    @CurrentUser() user: SignedIn,
    @Body(new ZodPipe(updateMeRequestSchema)) body: UpdateMeRequest,
    @Ip() ip: string,
  ): Promise<MeResponse> {
    return this.users.updateMe(user.userId, body, ip);
  }
}
