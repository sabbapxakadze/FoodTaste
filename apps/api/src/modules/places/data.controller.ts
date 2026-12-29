import { Controller, Get, Header } from '@nestjs/common';
import { Public } from '../../common/auth.js';
import { ExportService } from './export.service.js';

@Public()
@Controller('data')
export class DataController {
  constructor(private readonly exports: ExportService) {}

  @Get('places.json')
  @Header('Content-Disposition', 'attachment; filename="foodtaste-places.json"')
  places() {
    return this.exports.places();
  }
}
