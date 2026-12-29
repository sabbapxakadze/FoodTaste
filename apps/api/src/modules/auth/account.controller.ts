import { Body, Controller, HttpCode, HttpStatus, Ip, Post, Res } from '@nestjs/common';
import {
  changePasswordRequestSchema,
  deleteAccountRequestSchema,
  type ChangePasswordRequest,
  type DeleteAccountRequest,
} from '@foodtaste/contracts';
import type { Response } from 'express';
import { CurrentUser, type SignedIn } from '../../common/auth.js';
import { ZodPipe } from '../../common/zod.pipe.js';
import { AccountService } from './account.service.js';
import { clearRefreshCookie } from './refresh-cookie.js';

/** Under `auth`, so that the refresh cookie's path covers these too. All need sign-in. */
@Controller('auth')
export class AccountController {
  constructor(private readonly account: AccountService) {}

  @Post('password/change')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(
    @CurrentUser() user: SignedIn,
    @Body(new ZodPipe(changePasswordRequestSchema)) body: ChangePasswordRequest,
    @Ip() ip: string,
  ) {
    await this.account.changePassword(user, body, ip);
  }

  @Post('account/delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteAccount(
    @CurrentUser() user: SignedIn,
    @Body(new ZodPipe(deleteAccountRequestSchema)) body: DeleteAccountRequest,
    @Ip() ip: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.account.deleteAccount(user, body, ip);
    clearRefreshCookie(response);
  }
}
