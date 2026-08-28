import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
}

let transporterPromise: Promise<Transporter> | null = null;

async function getTransporter(): Promise<Transporter> {
  if (transporterPromise) return transporterPromise;

  transporterPromise = (async () => {
    const host = process.env.SMTP_HOST;

    if (host) {
      const password = process.env.SMTP_PASSWORD ?? process.env.SMTP_PASS;
      return nodemailer.createTransport({
        host,
        port: Number(process.env.SMTP_PORT ?? 587),
        secure: process.env.SMTP_SECURE === 'true',
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: password } : undefined,
      });
    }

    const testAccount = await nodemailer.createTestAccount();
    console.log('[EmailService] SMTP_HOST belum di-set, pakai Ethereal (SMTP palsu buat dev):');
    console.log('[EmailService] Login inbox palsu di https://ethereal.email pakai:', testAccount.user, '/', testAccount.pass);

    return nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
  })();

  return transporterPromise;
}

export class EmailService {
  async send(input: SendEmailInput): Promise<void> {
    const transporter = await getTransporter();

    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM ?? process.env.MAIL_FROM ?? '"Lumeno" <no-reply@lumeno.test>',
      to: input.to,
      subject: input.subject,
      html: input.html,
    });

    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      console.log('[EmailService] Preview email (Ethereal):', previewUrl);
    }
  }
}
