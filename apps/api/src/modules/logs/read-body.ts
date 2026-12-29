import type { IncomingMessage } from 'node:http';
import { ApiError } from '../../common/errors.js';

/**
 * The raw request body, up to `max` bytes. The app's own body reader takes only JSON of 32 kB,
 * and stays that way for every route.
 */
export async function readBody(request: IncomingMessage, max: number) {
  const chunks: Buffer[] = [];
  let size = 0;
  // What is over the limit is read and thrown away, not kept: answering while the sender is
  // still sending would cut the connection, and they would never see why.
  for await (const chunk of request) {
    size += (chunk as Buffer).length;
    if (size <= max) chunks.push(chunk as Buffer);
  }
  if (size > max) throw new ApiError('payload_too_large');
  return Buffer.concat(chunks);
}
