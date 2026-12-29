import { Controller, Get } from '@nestjs/common';
import type { MeResponse } from '@foodtaste/contracts';
import { CurrentUser, type SignedIn } from '../../common/auth.js';
import { UsersService } from './users.service.js';

@Controller('me')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  me(@CurrentUser() user: SignedIn): Promise<MeResponse> {
    return this.users.me(user.userId);
  }
}
