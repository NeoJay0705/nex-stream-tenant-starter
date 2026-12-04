import nodemailer, { type Transporter } from 'nodemailer';

export interface OutgoingMail {
  to: string;
  subject: string;
  text: string;
}

/** Sends one email. Rejects when the message could not be handed over. */
export interface Mailer {
  send(mail: OutgoingMail): Promise<void>;
  close(): Promise<void>;
}

/** SMTP through nodemailer (`SMTP_URL`, for example `smtp://127.0.0.1:1025` for Mailpit). */
export function createSmtpMailer(smtpUrl: string, from: string): Mailer {
  const transport: Transporter = nodemailer.createTransport({
    url: smtpUrl,
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10_000,
  });
  return {
    async send(mail) {
      await transport.sendMail({ from, to: mail.to, subject: mail.subject, text: mail.text });
    },
    close() {
      transport.close();
      return Promise.resolve();
    },
  };
}

/** Collects mails in memory (tests). `failNext` makes the next sends reject. */
export interface MemoryMailer extends Mailer {
  readonly sent: OutgoingMail[];
  failNext(count?: number): void;
  /** The mails sent to `to`, oldest first. */
  to(to: string): OutgoingMail[];
}

export function createMemoryMailer(): MemoryMailer {
  const sent: OutgoingMail[] = [];
  let failures = 0;
  return {
    sent,
    failNext(count = 1) {
      failures = count;
    },
    to: (to) => sent.filter((m) => m.to === to),
    send(mail) {
      if (failures > 0) {
        failures--;
        return Promise.reject(new Error('simulated SMTP failure'));
      }
      sent.push(mail);
      return Promise.resolve();
    },
    close: () => Promise.resolve(),
  };
}
