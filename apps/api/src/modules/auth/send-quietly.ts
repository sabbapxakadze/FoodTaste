import { Logger } from '@nestjs/common';
import { safeError } from '../../common/safe-error.js';
import type { Mail, Mailer } from '../../infra/mailer.js';

const logger = new Logger('Mail');

/**
 * Sends without making the request wait. For notices about something already done, and for
 * mail whose speed or failure would show whether an address has an account.
 */
export function sendQuietly(mailer: Mailer, mail: Mail) {
  void mailer.send(mail).catch((error: unknown) => logger.error(safeError(error)));
}
