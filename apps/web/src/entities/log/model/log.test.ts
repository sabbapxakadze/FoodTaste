import { PHOTO_MAX_BYTES } from '@foodtaste/contracts';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../shared/api';
import {
  changedLogSchema,
  newLogSchema,
  pickPhotos,
  readChangedLog,
  readNewLog,
  today,
  uploadPhotos,
} from './log';

const branch = '3f0c2f7e-7a1a-4c55-9a59-0d7f7a1f2b11';

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}

const file = (name: string, type = 'image/jpeg', size = 10) =>
  new File([new Uint8Array(size)], name, { type });

describe('typed log', () => {
  it('leaves empty fields out of a new log', () => {
    const read = readNewLog(form({ rating: '8', worthIt: '', price: '', review: ' ' }), branch);
    expect(newLogSchema.parse(read)).toEqual({ branchId: branch, rating: 8 });
  });

  it('keeps what was typed', () => {
    const data = form({ rating: '10', worthIt: 'no', price: '14,50', review: 'a\r\nb', dishSlug: 'x' });
    expect(newLogSchema.parse(readNewLog(data, branch))).toMatchObject({
      worthIt: false,
      price: '14.50',
      review: 'a\nb',
      dishSlug: 'x',
    });
  });

  it('empties fields with null when changing', () => {
    const read = readChangedLog(form({ rating: '3', worthIt: '', price: '', review: '' }));
    expect(changedLogSchema.parse(read)).toEqual({
      rating: 3,
      worthIt: null,
      price: null,
      review: null,
    });
  });

  it('asks for a rating, a branch and a date that is not in the future', () => {
    const read = readNewLog(form({ visitedOn: '2999-01-01' }), '');
    const paths = newLogSchema.safeParse(read).error?.issues.map((issue) => issue.path[0]);
    expect(paths).toEqual(expect.arrayContaining(['rating', 'branchId']));
    const future = newLogSchema.safeParse(readNewLog(form({ rating: '5', visitedOn: '2999-01-01' }), branch));
    expect(future.error?.issues[0]?.path).toEqual(['visitedOn']);
  });

  it('takes the date in Georgia', () => {
    expect(today(new Date('2026-03-01T21:00:00Z'))).toBe('2026-03-02');
  });
});

describe('photos', () => {
  it('refuses wrong kinds, large files and a fifth photo', () => {
    const picked = [
      file('a.gif', 'image/gif'),
      file('big.png', 'image/png', PHOTO_MAX_BYTES + 1),
      file('full.webp', 'image/webp', PHOTO_MAX_BYTES),
      file('two.jpg'),
      file('over.jpg'),
    ];
    const { files, refused } = pickPhotos(picked, 2);
    expect(files.map((f) => f.name)).toEqual(['full.webp', 'two.jpg']);
    expect(refused.map((r) => r.problem)).toEqual(['type', 'size', 'count']);
  });

  it('goes on after a photo fails and says which', async () => {
    const sent: string[] = [];
    const failed = await uploadPhotos([file('1.jpg'), file('2.jpg'), file('3.jpg')], async (f) => {
      if (f.name === '2.jpg') throw new ApiError('payload_too_large', 413);
      sent.push(f.name);
    });
    expect(sent).toEqual(['1.jpg', '3.jpg']);
    expect(failed).toEqual([{ name: '2.jpg', code: 'payload_too_large' }]);
  });

  it('keeps what the API says is wrong with a picture', async () => {
    const failed = await uploadPhotos([file('1.jpg')], async () => {
      throw new ApiError('validation_failed', 400, [{ field: 'photo', code: 'invalid_image' }]);
    });
    expect(failed).toEqual([{ name: '1.jpg', code: 'validation_failed', reason: 'invalid_image' }]);
  });
});
