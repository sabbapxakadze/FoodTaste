import { Global, Module } from '@nestjs/common';
import { CONFIG, type Config } from './config.js';

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

export abstract class Mailer {
  abstract send(mail: Mail): Promise<void>;
}

/**
 * Development only: prints the mail, link included, in the terminal. It refuses to start
 * anywhere that could be a real server, because links are secrets.
 */
export class ConsoleMailer extends Mailer {
  constructor(config: Pick<Config, 'NODE_ENV' | 'HOST'>) {
    super();
    if (config.NODE_ENV === 'production' || config.HOST !== '127.0.0.1') {
      throw new Error('No email service is configured. The console mailer is for local use only.');
    }
  }

  async send({ to, subject, text }: Mail) {
    console.log(`\n--- email to ${to}: ${subject}\n${text}\n---\n`);
  }
}

@Global()
@Module({
  providers: [
    { provide: Mailer, inject: [CONFIG], useFactory: (config: Config) => new ConsoleMailer(config) },
  ],
  exports: [Mailer],
})
export class MailerModule {}
