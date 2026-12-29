import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import sharp from 'sharp';
import { ApiError } from '../../common/errors.js';
import { safeError } from '../../common/safe-error.js';
import { CONFIG, type Config } from '../../infra/config.js';
import { PHOTO_STORAGE, type PhotoStorage } from './photo-storage.js';

/** Longest side of a stored photo. */
const MAX_SIDE = 1600;
/** About a 50 megapixel camera. A small file can claim far more, to fill the memory. */
const MAX_INPUT_PIXELS = 50_000_000;
export const SIGNED_URL_SECONDS = 10 * 60;

// The image library can open many formats (SVG, PDF, TIFF...). Strangers' files only get these.
sharp.block({ operation: ['VipsForeignLoad'] });
sharp.unblock({
  operation: ['VipsForeignLoadJpegBuffer', 'VipsForeignLoadPngBuffer', 'VipsForeignLoadWebpBuffer'],
});

@Injectable()
export class MediaService {
  private readonly logger = new Logger('Media');
  /** A key of its own, made from AUTH_SECRET, so that a photo signature is never a login token. */
  private readonly signingKey: Buffer;

  constructor(
    @Inject(CONFIG) config: Config,
    @Inject(PHOTO_STORAGE) private readonly storage: PhotoStorage,
  ) {
    this.signingKey = createHmac('sha256', config.AUTH_SECRET).update('photo-url-v1').digest();
  }

  /**
   * Re-makes an upload as a new WebP file. Nothing of the original file is kept, so location and
   * camera data are gone.
   */
  async process(upload: Buffer) {
    try {
      const { data, info } = await sharp(upload, { limitInputPixels: MAX_INPUT_PIXELS })
        // Turns the picture the way the camera said, before that note is thrown away.
        .autoOrient()
        .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer({ resolveWithObject: true });
      return { data, width: info.width, height: info.height };
    } catch {
      throw new ApiError('validation_failed', [{ field: 'photo', code: 'invalid_image' }]);
    }
  }

  /** Returns the new file's random name. */
  async save(bytes: Buffer) {
    const key = `${randomUUID()}.webp`;
    await this.storage.save(key, bytes);
    return key;
  }

  read(key: string) {
    return this.storage.read(key);
  }

  /** Never fails the request: the database no longer points at these files. */
  async remove(keys: string[]) {
    for (const key of keys) {
      await this.storage.remove(key).catch((error) => this.logger.error(safeError(error)));
    }
  }

  url(photoId: string, signed: boolean) {
    const path = `/api/v1/photos/${photoId}`;
    if (!signed) return path;
    const exp = Math.floor(Date.now() / 1000) + SIGNED_URL_SECONDS;
    return `${path}?exp=${exp}&sig=${this.signature(photoId, String(exp))}`;
  }

  isSignatureValid(photoId: string, exp: unknown, sig: unknown) {
    if (typeof exp !== 'string' || typeof sig !== 'string' || !/^\d{1,12}$/.test(exp)) return false;
    const expected = Buffer.from(this.signature(photoId, exp));
    const given = Buffer.from(sig);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;
    return Number(exp) > Date.now() / 1000;
  }

  private signature(photoId: string, exp: string) {
    return createHmac('sha256', this.signingKey).update(`${photoId}.${exp}`).digest('base64url');
  }
}
