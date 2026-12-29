import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Where photo files live. Local disk for now; Cloudflare R2 will implement the same three. */
export interface PhotoStorage {
  save(key: string, bytes: Buffer): Promise<void>;
  /** Undefined if there is no such file. */
  read(key: string): Promise<Buffer | undefined>;
  /** Removing a file that is not there is fine. */
  remove(key: string): Promise<void>;
}

export const PHOTO_STORAGE = Symbol('PHOTO_STORAGE');

export class LocalDiskStorage implements PhotoStorage {
  constructor(private readonly directory: string) {}

  async save(key: string, bytes: Buffer) {
    await mkdir(this.directory, { recursive: true });
    await writeFile(this.path(key), bytes, { flag: 'wx' });
  }

  async read(key: string) {
    try {
      return await readFile(this.path(key));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
      throw error;
    }
  }

  async remove(key: string) {
    await rm(this.path(key), { force: true });
  }

  /** Keys are made by us. Anything else is refused, so no key can point outside the directory. */
  private path(key: string) {
    if (!/^[0-9a-f-]{36}\.webp$/.test(key)) throw new Error('Not a photo key');
    return join(this.directory, key);
  }
}
