import { Controller, Get } from '@nestjs/common';
import type { CityList } from '@foodtaste/contracts';
import { Public } from '../../common/auth.js';
import { GeoService } from './geo.service.js';

@Public()
@Controller('geo')
export class GeoController {
  constructor(private readonly geo: GeoService) {}

  @Get('cities')
  cities(): Promise<CityList> {
    return this.geo.list();
  }
}
