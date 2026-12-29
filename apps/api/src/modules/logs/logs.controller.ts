import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  createLogRequestSchema,
  logListQuerySchema,
  PHOTO_MAX_BYTES,
  updateLogRequestSchema,
  type CreatedLogResponse,
  type CreateLogRequest,
  type Log,
  type LogList,
  type LogPhoto,
  type UpdateLogRequest,
} from '@foodtaste/contracts';
import type { Request } from 'express';
import type { z } from 'zod';
import { CurrentUser, Public, type SignedIn } from '../../common/auth.js';
import { IdPipe } from '../../common/id.pipe.js';
import { NoNulPipe } from '../../common/no-nul.pipe.js';
import { ZodPipe } from '../../common/zod.pipe.js';
import { LogsService } from './logs.service.js';
import { PhotosService } from './photos.service.js';
import { readBody } from './read-body.js';
import { ReadingService } from './reading.service.js';

const noNul = new NoNulPipe();

@Controller('logs')
export class LogsController {
  constructor(
    private readonly logs: LogsService,
    private readonly reading: ReadingService,
    private readonly photos: PhotosService,
  ) {}

  @Public()
  @Get(':id')
  one(@Param('id', IdPipe) id: string): Promise<Log> {
    return this.reading.one(id);
  }

  @Post()
  create(
    @CurrentUser() user: SignedIn,
    @Body(noNul, new ZodPipe(createLogRequestSchema)) body: CreateLogRequest,
    @Ip() ip: string,
  ): Promise<CreatedLogResponse> {
    return this.logs.create(user.userId, body, ip);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  update(
    @CurrentUser() user: SignedIn,
    @Param('id', IdPipe) id: string,
    @Body(noNul, new ZodPipe(updateLogRequestSchema)) body: UpdateLogRequest,
  ) {
    return this.logs.update(user.userId, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: SignedIn, @Param('id', IdPipe) id: string) {
    return this.logs.remove(user.userId, id);
  }

  /** The body is the picture itself, not a form. */
  @Post(':id/photos')
  addPhoto(
    @CurrentUser() user: SignedIn,
    @Param('id', IdPipe) id: string,
    @Req() request: Request,
    @Ip() ip: string,
  ): Promise<LogPhoto> {
    const body = () => readBody(request, PHOTO_MAX_BYTES);
    return this.photos.add(user.userId, id, request.headers['content-type'], body, ip);
  }

  @Delete(':id/photos/:photoId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removePhoto(
    @CurrentUser() user: SignedIn,
    @Param('id', IdPipe) id: string,
    @Param('photoId', IdPipe) photoId: string,
  ) {
    return this.photos.remove(user.userId, id, photoId);
  }
}

@Controller('me/logs')
export class MyLogsController {
  constructor(private readonly reading: ReadingService) {}

  @Get()
  list(
    @CurrentUser() user: SignedIn,
    @Query(noNul, new ZodPipe(logListQuerySchema.strict()))
    query: z.output<typeof logListQuerySchema>,
  ): Promise<LogList> {
    return this.reading.mine(user.userId, query.cursor);
  }

  @Get(':id')
  one(@CurrentUser() user: SignedIn, @Param('id', IdPipe) id: string): Promise<Log> {
    return this.reading.myOne(user.userId, id);
  }
}
