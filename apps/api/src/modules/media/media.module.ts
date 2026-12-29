import { Module } from '@nestjs/common';
import { CONFIG, type Config } from '../../infra/config.js';
import { MediaService } from './media.service.js';
import { LocalDiskStorage, PHOTO_STORAGE } from './photo-storage.js';

@Module({
  providers: [
    MediaService,
    {
      provide: PHOTO_STORAGE,
      inject: [CONFIG],
      useFactory: (config: Config) => new LocalDiskStorage(config.PHOTOS_DIR),
    },
  ],
  exports: [MediaService],
})
export class MediaModule {}
