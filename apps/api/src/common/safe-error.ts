/**
 * Describes an error for the logs without its message. Database errors put query values
 * (emails, password hashes, token hashes) into their messages.
 */
export function safeError(error: unknown): string {
  if (!(error instanceof Error)) return 'A value that is not an Error was thrown';

  const source = (error.cause instanceof Error ? error.cause : error) as Error & {
    code?: unknown;
    constraint?: unknown;
  };
  const parts = [error.constructor.name];
  if (typeof source.code === 'string') parts.push(`code=${source.code}`);
  if (typeof source.constraint === 'string') parts.push(`constraint=${source.constraint}`);

  // Only the "at ..." lines: everything before them repeats the message.
  const frames = (error.stack ?? '').split('\n').filter((line) => /^\s+at /.test(line));
  return [parts.join(' '), ...frames].join('\n');
}
