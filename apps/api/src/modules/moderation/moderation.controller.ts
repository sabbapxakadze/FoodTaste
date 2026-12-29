import { Body, Controller, Get, HttpCode, HttpStatus, Ip, Param, Post, Query, UseGuards } from '@nestjs/common';
import {
  createReportRequestSchema,
  hideRequestSchema,
  logListQuerySchema,
  type CreateReportRequest,
  type HideRequest,
  type ModerationReportList,
} from '@foodtaste/contracts';
import type { z } from 'zod';
import { CurrentUser, type SignedIn } from '../../common/auth.js';
import { IdPipe } from '../../common/id.pipe.js';
import { NoNulPipe } from '../../common/no-nul.pipe.js';
import { ZodPipe } from '../../common/zod.pipe.js';
import { ModerationService } from './moderation.service.js';
import { ModeratorGuard } from './moderator.guard.js';
import { ReportsService } from './reports.service.js';

const noNul = new NoNulPipe();

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @CurrentUser() user: SignedIn,
    @Body(noNul, new ZodPipe(createReportRequestSchema)) body: CreateReportRequest,
    @Ip() ip: string,
  ) {
    return this.reports.create(user.userId, body, ip);
  }
}

@UseGuards(ModeratorGuard)
@Controller('moderation')
export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  @Get('reports')
  list(
    @Query(noNul, new ZodPipe(logListQuerySchema.strict()))
    query: z.output<typeof logListQuerySchema>,
  ): Promise<ModerationReportList> {
    return this.moderation.list(query.cursor);
  }

  @Post('reports/:id/dismiss')
  @HttpCode(HttpStatus.NO_CONTENT)
  dismiss(@CurrentUser() user: SignedIn, @Ip() ip: string, @Param('id', IdPipe) id: string) {
    return this.moderation.dismiss({ userId: user.userId, ip }, id);
  }

  @Post('logs/:id/hide')
  @HttpCode(HttpStatus.NO_CONTENT)
  hideLog(
    @CurrentUser() user: SignedIn,
    @Ip() ip: string,
    @Param('id', IdPipe) id: string,
    @Body(noNul, new ZodPipe(hideRequestSchema)) body: HideRequest,
  ) {
    return this.moderation.hideLog({ userId: user.userId, ip }, id, body.reason);
  }

  @Post('logs/:id/unhide')
  @HttpCode(HttpStatus.NO_CONTENT)
  unhideLog(@CurrentUser() user: SignedIn, @Ip() ip: string, @Param('id', IdPipe) id: string) {
    return this.moderation.unhideLog({ userId: user.userId, ip }, id);
  }

  @Post('photos/:id/hide')
  @HttpCode(HttpStatus.NO_CONTENT)
  hidePhoto(@CurrentUser() user: SignedIn, @Ip() ip: string, @Param('id', IdPipe) id: string) {
    return this.moderation.hidePhoto({ userId: user.userId, ip }, id);
  }
}
