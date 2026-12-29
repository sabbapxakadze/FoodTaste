// The parts of logging that need no screen, so that they can be tested on their own.
// The rules themselves live in the API; this only shapes what was typed and picked.
import {
  createLogRequestSchema,
  PHOTO_MAX_BYTES,
  PHOTO_TYPES,
  PHOTOS_PER_LOG,
  updateLogRequestSchema,
} from '@foodtaste/contracts';
import { ApiError, type ApiErrorCode } from '../../../shared/api';
import { optionalPrice, optionalText } from '../../../shared/lib/input';

/** YYYY-MM-DD in Georgia. A second country needs the zone from its data. */
export function today(now = new Date()) {
  // The Swedish way of writing a date is YYYY-MM-DD.
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tbilisi' }).format(now);
}

const notFuture = (value: { visitedOn?: string }) =>
  value.visitedOn === undefined || value.visitedOn <= today();

export const newLogSchema = createLogRequestSchema.refine(notFuture, { path: ['visitedOn'] });
export const changedLogSchema = updateLogRequestSchema.refine(notFuture, { path: ['visitedOn'] });

function typed(data: FormData) {
  const rating = data.get('rating');
  const worthIt = data.get('worthIt');
  // A form sends line breaks as two characters; the 2,000 limit should count them as one.
  const review = optionalText(data.get('review'))?.replace(/\r\n/g, '\n');
  return {
    rating: rating ? Number(rating) : undefined,
    worthIt: worthIt === 'yes' ? true : worthIt === 'no' ? false : undefined,
    review,
    price: optionalPrice(data.get('price')),
    visitedOn: optionalText(data.get('visitedOn')),
  };
}

/** For a new log, an empty field is left out. */
export function readNewLog(data: FormData, branchId: string) {
  return { branchId, dishSlug: optionalText(data.get('dishSlug')), ...typed(data) };
}

/** For a change, an emptied field is sent as null. */
export function readChangedLog(data: FormData) {
  const { worthIt, review, price, ...rest } = typed(data);
  return { ...rest, worthIt: worthIt ?? null, review: review ?? null, price: price ?? null };
}

export type PhotoProblem = 'type' | 'size' | 'count';

/** Which of the newly picked files can be added. `taken` counts the photos already there. */
export function pickPhotos(picked: File[], taken: number) {
  const files: File[] = [];
  const refused: { name: string; problem: PhotoProblem }[] = [];
  for (const file of picked) {
    let problem: PhotoProblem | undefined;
    if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) problem = 'type';
    else if (file.size > PHOTO_MAX_BYTES) problem = 'size';
    else if (taken + files.length >= PHOTOS_PER_LOG) problem = 'count';

    if (problem) refused.push({ name: file.name, problem });
    else files.push(file);
  }
  return { files, refused };
}

export interface FailedPhoto {
  name: string;
  code: ApiErrorCode;
  /** What the API says is wrong with the picture itself, such as "invalid_image". */
  reason?: string;
}

/** One by one. A photo that fails does not stop the others, and the log stays. */
export async function uploadPhotos(
  files: File[],
  upload: (file: File) => Promise<unknown>,
  onStart?: (number: number) => void,
) {
  const failed: FailedPhoto[] = [];
  for (const [index, file] of files.entries()) {
    onStart?.(index + 1);
    try {
      await upload(file);
    } catch (error) {
      const known = error instanceof ApiError ? error : new ApiError('internal_error', 0);
      const reason = known.details.find((detail) => detail.field === 'photo')?.code;
      failed.push({ name: file.name, code: known.code, ...(reason && { reason }) });
    }
  }
  return failed;
}
