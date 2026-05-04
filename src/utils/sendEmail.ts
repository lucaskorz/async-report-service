import { Resend, type CreateEmailOptions } from 'resend';

const resend = new Resend();

export async function sendEmail(params: CreateEmailOptions) {
  await resend.emails.send({ ...params });
}