import { Controller, Get, Param, Query, Res, StreamableFile, type PipeTransform } from '@nestjs/common';
import {
  logListQuerySchema,
  placeListQuerySchema,
  type DishRatingSummary,
  type Highlights,
  type LogList,
  type PlaceScores,
  type PublicProfile,
} from '@foodtaste/contracts';
import type { Response } from 'express';
import { z } from 'zod';
import { Public } from '../../common/auth.js';
import { ApiError } from '../../common/errors.js';
import { IdPipe } from '../../common/id.pipe.js';
import { NoNulPipe } from '../../common/no-nul.pipe.js';
import { ZodPipe } from '../../common/zod.pipe.js';
import { PhotosService } from './photos.service.js';
import { ReadingService } from './reading.service.js';

/** An address that could never exist is simply not found. */
const pattern = (allowed: RegExp): PipeTransform<string, string> => ({
  transform(value) {
    if (!allowed.test(value)) throw new ApiError('not_found');
    return value;
  },
});
const username = pattern(/^[a-z0-9_]{3,30}$/);
const slug = pattern(/^[a-z0-9-]{1,100}$/);

const page = [new NoNulPipe(), new ZodPipe(logListQuerySchema.strict())];
type Page = z.output<typeof logListQuerySchema>;

@Public()
@Controller('users')
export class ProfilesController {
  constructor(private readonly reading: ReadingService) {}

  @Get(':username')
  profile(@Param('username', username) name: string): Promise<PublicProfile> {
    return this.reading.profile(name);
  }

  @Get(':username/logs')
  logs(@Param('username', username) name: string, @Query(...page) query: Page): Promise<LogList> {
    return this.reading.ofUser(name, query.cursor);
  }
}

/** The log side of a place's address. The place itself is served by the places module. */
@Public()
@Controller('places/:slug')
export class PlaceLogsController {
  constructor(private readonly reading: ReadingService) {}

  @Get('scores')
  scores(@Param('slug', slug) place: string): Promise<PlaceScores> {
    return this.reading.placeScores(place);
  }

  @Get('logs')
  logs(@Param('slug', slug) place: string, @Query(...page) query: Page): Promise<LogList> {
    return this.reading.ofPlace(place, query.cursor);
  }

  @Get('dishes/:dishSlug/summary')
  dishSummary(
    @Param('slug', slug) place: string,
    @Param('dishSlug', slug) dish: string,
  ): Promise<DishRatingSummary> {
    return this.reading.dishSummary(place, dish);
  }

  @Get('dishes/:dishSlug/logs')
  dishLogs(
    @Param('slug', slug) place: string,
    @Param('dishSlug', slug) dish: string,
    @Query(...page) query: Page,
  ): Promise<LogList> {
    return this.reading.ofDish(place, dish, query.cursor);
  }
}

const { country, city } = placeListQuerySchema.shape;
/** A city is named with its country: both, or neither for everywhere. */
const highlightsQuery = z
  .strictObject({ country: country.optional(), city: city.optional() })
  .superRefine((query, context) => {
    if ((query.country === undefined) === (query.city === undefined)) return;
    const missing = query.country === undefined ? 'country' : 'city';
    context.addIssue({ code: 'custom', path: [missing], message: 'required' });
  });

@Public()
@Controller('highlights')
export class HighlightsController {
  constructor(private readonly reading: ReadingService) {}

  @Get()
  highlights(
    @Query(new NoNulPipe(), new ZodPipe(highlightsQuery)) query: z.output<typeof highlightsQuery>,
  ): Promise<Highlights> {
    const { country, city } = query;
    return this.reading.highlights(country && city ? { country, city } : undefined);
  }
}

@Public()
@Controller('photos')
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  @Get(':photoId')
  async file(
    @Param('photoId', IdPipe) photoId: string,
    @Query() query: Record<string, unknown>,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { bytes, cacheControl } = await this.photos.view(photoId, query.exp, query.sig);
    // nosniff comes from helmet, for every answer.
    response.setHeader('Cache-Control', cacheControl);
    return new StreamableFile(bytes, { type: 'image/webp', length: bytes.length });
  }
}
