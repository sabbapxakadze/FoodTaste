import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { logPhotos } from '../src/infra/schema.js';
import { startApi, type TestApi } from './places-helpers.js';
import { testPhotosDir } from './test-database.js';

let t: TestApi;
let city: Awaited<ReturnType<TestApi['city']>>;
let jpeg: Buffer;
let counter = 0;

type Person = Awaited<ReturnType<TestApi['person']>>;

const picture = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#c33' } });

beforeAll(async () => {
  t = await startApi();
  city = await t.city('photoville', 30, 30);
  jpeg = await picture(40, 20).jpeg().toBuffer();
});

afterAll(() => t.close());

async function newLog(person: Person) {
  const place = await t.place(city, { slug: `photo-place-${++counter}` });
  const response = await person.post('logs', { branchId: place.branchId, rating: 7 });
  return response.body.id as string;
}

const keyOf = async (photoId: string) =>
  (await t.db.select().from(logPhotos).where(eq(logPhotos.id, photoId)))[0]!.storageKey;
const fileExists = (key: string) => existsSync(join(testPhotosDir, key));
const download = (url: string) => t.api.get(url).buffer(true).parse((response, done) => {
  const chunks: Buffer[] = [];
  response.on('data', (chunk: Buffer) => chunks.push(chunk));
  response.on('end', () => done(null, Buffer.concat(chunks)));
});

describe('uploading', () => {
  it('turns the picture upright, shrinks it and drops location and camera data', async () => {
    const person = await t.person();
    const log = await newLog(person);
    const original = await picture(3000, 1000)
      .jpeg()
      .withExif({
        IFD0: { Make: 'SecretCamera' },
        IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '42/1 16/1 0/1' },
      })
      .withMetadata({ orientation: 6 })
      .toBuffer();
    expect((await sharp(original).metadata()).exif?.toString('latin1')).toContain('SecretCamera');

    const response = await person.upload(`logs/${log}/photos`, original);
    expect(response.status).toBe(201);
    // Orientation 6 is a quarter turn: tall now.
    expect(response.body).toMatchObject({ width: 533, height: 1600 });

    const stored = readFileSync(join(testPhotosDir, await keyOf(response.body.id)));
    const info = await sharp(stored).metadata();
    expect(info).toMatchObject({ format: 'webp', width: 533, height: 1600 });
    expect([info.exif, info.xmp, info.iptc, info.orientation]).toEqual([undefined, undefined, undefined, undefined]);
    expect(stored.toString('latin1')).not.toContain('SecretCamera');
  });

  it('accepts png and webp, and judges by the bytes rather than the header', async () => {
    const person = await t.person();
    const log = await newLog(person);
    const path = `logs/${log}/photos`;
    expect((await person.upload(path, await picture(9, 9).png().toBuffer(), 'image/png')).status).toBe(201);
    expect((await person.upload(path, await picture(9, 9).webp().toBuffer(), 'image/webp')).status).toBe(201);
    for (const bytes of [
      Buffer.from('not a picture at all'),
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'),
      await picture(9, 9).gif().toBuffer(),
      await picture(9, 9).tiff().toBuffer(),
      Buffer.alloc(0),
      // A small file that claims 64 million pixels.
      await picture(8000, 8000).png().toBuffer(),
    ]) {
      const response = await person.upload(path, bytes);
      expect(response.status).toBe(400);
      expect(response.body.details).toEqual([{ field: 'photo', code: 'invalid_image' }]);
    }
    const gif = await person.upload(path, await picture(9, 9).gif().toBuffer(), 'image/gif');
    expect(gif.body.details).toEqual([{ field: 'photo', code: 'unsupported_type' }]);
  });

  it('refuses a file over the size limit, and other people', async () => {
    const [person, other] = [await t.person(), await t.person()];
    const log = await newLog(person);
    const big = Buffer.alloc(8 * 1024 * 1024 + 1);
    expect((await person.upload(`logs/${log}/photos`, big)).status).toBe(413);
    expect((await other.upload(`logs/${log}/photos`, jpeg)).status).toBe(404);
    const anonymous = await t.api.post(`/api/v1/logs/${log}/photos`).set('Content-Type', 'image/jpeg').send(jpeg);
    expect(anonymous.status).toBe(401);
  });

  it('keeps at most four, also when they arrive together', async () => {
    const person = await t.person();
    const log = await newLog(person);
    const before = readdirSync(testPhotosDir).length;
    const answers = await Promise.all(
      Array.from({ length: 6 }, () => person.upload(`logs/${log}/photos`, jpeg)),
    );
    expect(answers.map((a) => a.status).sort()).toEqual([201, 201, 201, 201, 409, 409]);
    // The refused ones left no file behind.
    expect(readdirSync(testPhotosDir).length).toBe(before + 4);
    expect((await t.get(`logs/${log}`)).body.photos).toHaveLength(4);

    const fifth = await person.upload(`logs/${log}/photos`, jpeg);
    expect(fifth.body.details).toEqual([{ field: 'photo', code: 'too_many' }]);

    // A freed place can be used again.
    const second = (await t.get(`logs/${log}`)).body.photos[1].id;
    await person.delete(`logs/${log}/photos/${second}`);
    expect((await person.upload(`logs/${log}/photos`, jpeg)).status).toBe(201);
  });

  it('allows 100 attempts a day', async () => {
    const person = await t.person();
    const log = await newLog(person);
    for (let i = 0; i < 100; i++) await person.upload(`logs/${log}/photos`, Buffer.from('x'));
    expect((await person.upload(`logs/${log}/photos`, jpeg)).status).toBe(429);
  });
});

describe('serving', () => {
  async function withPhoto(overrides: object = {}) {
    const person = await t.person(overrides);
    const log = await newLog(person);
    const photo = (await person.upload(`logs/${log}/photos`, jpeg)).body;
    return { person, log, photo, plain: `/api/v1/photos/${photo.id}` };
  }

  it('serves a public photo to anyone, with safe headers', async () => {
    const { plain, log } = await withPhoto();
    expect((await t.get(`logs/${log}`)).body.photos[0].url).toBe(plain);
    const response = await download(plain);
    expect(response.status).toBe(200);
    expect(response.headers).toMatchObject({
      'content-type': 'image/webp',
      'x-content-type-options': 'nosniff',
      'cache-control': 'public, max-age=300',
    });
    expect((await sharp(response.body as Buffer).metadata()).format).toBe('webp');
    expect((await t.api.get('/api/v1/photos/..%2F..%2F.env')).status).toBe(404);
  });

  it('needs a valid signature for a private person’s photo', async () => {
    const { person, log, photo, plain } = await withPhoto({ isPrivate: true });
    expect((await t.api.get(plain)).status).toBe(404);
    const { url } = (await person.get(`me/logs/${log}`)).body.photos[0];
    expect(url).toMatch(new RegExp(`^${plain}\\?exp=\\d+&sig=[\\w-]{43}$`));
    expect(photo.url).toContain('sig=');
    const good = await download(url);
    expect(good.status).toBe(200);
    expect(good.headers['cache-control']).toBe('private, no-store');

    const exp = Number(new URL(url, 'http://x').searchParams.get('exp'));
    for (const tampered of [
      url.slice(0, -2) + (url.endsWith('AA') ? 'BB' : 'AA'),
      url.replace(`exp=${exp}`, `exp=${exp + 1000}`),
      `${url}&sig=x`,
    ]) {
      expect((await t.api.get(tampered)).status, tampered).toBe(404);
    }
    // A signature is for one photo only.
    const other = await withPhoto({ isPrivate: true });
    expect((await t.api.get(url.replace(photo.id, other.photo.id))).status).toBe(404);

    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(exp * 1000 + 1000);
      expect((await t.api.get(url)).status).toBe(404);
    } finally {
      vi.useRealTimers();
    }
  });

  it('deletes the files with the photo, the log and the account', async () => {
    const one = await withPhoto();
    const key = await keyOf(one.photo.id);
    const other = await t.person();
    expect((await other.delete(`logs/${one.log}/photos/${one.photo.id}`)).status).toBe(404);
    expect((await one.person.delete(`logs/${one.log}/photos/${one.photo.id}`)).status).toBe(204);
    expect(fileExists(key)).toBe(false);
    expect((await t.api.get(one.plain)).status).toBe(404);

    const two = await withPhoto();
    const second = await keyOf(two.photo.id);
    await two.person.delete(`logs/${two.log}`);
    expect(fileExists(second)).toBe(false);

    const three = await withPhoto();
    const third = await keyOf(three.photo.id);
    await t.db.$client.query(
      `insert into sessions (id, user_id, family_id, token_hash, expires_at)
       values (gen_random_uuid(), $1, $2::uuid, $3, now() + interval '1 day')`,
      [three.person.id, three.person.sessionId, three.person.sessionId],
    );
    expect(fileExists(third)).toBe(true);
    expect((await three.person.post('auth/account/delete', {})).status).toBe(204);
    expect(fileExists(third)).toBe(false);
  });
});
