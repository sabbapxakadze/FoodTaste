import { Controller, Get, Query } from '@nestjs/common';
import { searchQuerySchema, type SearchResponse } from '@foodtaste/contracts';
import type { z } from 'zod';
import { Public } from '../../common/auth.js';
import { NoNulPipe } from '../../common/no-nul.pipe.js';
import { ZodPipe } from '../../common/zod.pipe.js';
import { PlacesService } from './places.service.js';

/** Here rather than in its own module: it reads only the tables this module owns. */
@Public()
@Controller('search')
export class SearchController {
  constructor(private readonly places: PlacesService) {}

  @Get()
  search(
    @Query(new NoNulPipe(), new ZodPipe(searchQuerySchema.strict()))
    query: z.output<typeof searchQuerySchema>,
  ): Promise<SearchResponse> {
    return this.places.search(query);
  }
}
