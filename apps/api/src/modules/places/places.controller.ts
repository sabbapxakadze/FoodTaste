import { Body, Controller, Get, Ip, Param, Post, Query } from '@nestjs/common';
import {
  createBranchRequestSchema,
  createDishRequestSchema,
  createPlaceRequestSchema,
  nearbyQuerySchema,
  placeListQuerySchema,
  similarDishesQuerySchema,
  similarPlacesQuerySchema,
  type CreateBranchRequest,
  type CreateDishRequest,
  type CreatedResponse,
  type CreatePlaceRequest,
  type DishDetail,
  type NearbyResponse,
  type PlaceDetail,
  type PlaceList,
  type SimilarResponse,
} from '@foodtaste/contracts';
import type { z } from 'zod';
import { CurrentUser, Public, type SignedIn } from '../../common/auth.js';
import { NoNulPipe } from '../../common/no-nul.pipe.js';
import { ZodPipe } from '../../common/zod.pipe.js';
import { AdditionsService } from './additions.service.js';
import { PlacesService } from './places.service.js';
import { SlugPipe } from './slug.pipe.js';

const noNul = new NoNulPipe();

// The fixed words (nearby, similar) must stay above ':slug'.
@Controller('places')
export class PlacesController {
  constructor(
    private readonly places: PlacesService,
    private readonly additions: AdditionsService,
  ) {}

  @Public()
  @Get()
  list(
    @Query(noNul, new ZodPipe(placeListQuerySchema.strict()))
    query: z.output<typeof placeListQuerySchema>,
  ): Promise<PlaceList> {
    return this.places.list(query);
  }

  @Public()
  @Get('nearby')
  nearby(
    @Query(noNul, new ZodPipe(nearbyQuerySchema.strict()))
    query: z.output<typeof nearbyQuerySchema>,
  ): Promise<NearbyResponse> {
    return this.places.nearby(query);
  }

  @Public()
  @Get('similar')
  similar(
    @Query(noNul, new ZodPipe(similarPlacesQuerySchema.strict()))
    query: z.output<typeof similarPlacesQuerySchema>,
  ): Promise<SimilarResponse> {
    return this.places.similar(query);
  }

  @Public()
  @Get(':slug')
  detail(@Param('slug', SlugPipe) slug: string): Promise<PlaceDetail> {
    return this.places.detail(slug);
  }

  @Public()
  @Get(':slug/similar-dishes')
  similarDishes(
    @Param('slug', SlugPipe) slug: string,
    @Query(noNul, new ZodPipe(similarDishesQuerySchema.strict()))
    query: z.output<typeof similarDishesQuerySchema>,
  ): Promise<SimilarResponse> {
    return this.places.similarDishes(slug, query.name);
  }

  @Public()
  @Get(':slug/dishes/:dishSlug')
  dish(
    @Param('slug', SlugPipe) slug: string,
    @Param('dishSlug', SlugPipe) dishSlug: string,
  ): Promise<DishDetail> {
    return this.places.dish(slug, dishSlug);
  }

  @Post()
  add(
    @CurrentUser() user: SignedIn,
    @Body(noNul, new ZodPipe(createPlaceRequestSchema)) body: CreatePlaceRequest,
    @Ip() ip: string,
  ): Promise<CreatedResponse> {
    return this.additions.addPlace(user.userId, body, ip);
  }

  @Post(':slug/branches')
  addBranch(
    @CurrentUser() user: SignedIn,
    @Param('slug', SlugPipe) slug: string,
    @Body(noNul, new ZodPipe(createBranchRequestSchema)) body: CreateBranchRequest,
    @Ip() ip: string,
  ): Promise<CreatedResponse> {
    return this.additions.addBranch(user.userId, slug, body, ip);
  }

  @Post(':slug/dishes')
  addDish(
    @CurrentUser() user: SignedIn,
    @Param('slug', SlugPipe) slug: string,
    @Body(noNul, new ZodPipe(createDishRequestSchema)) body: CreateDishRequest,
    @Ip() ip: string,
  ): Promise<CreatedResponse> {
    return this.additions.addDish(user.userId, slug, body, ip);
  }
}
