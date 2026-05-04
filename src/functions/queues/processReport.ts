import type { SQSEvent } from 'aws-lambda';

import { mbToBytes } from '../../utils/mbToBytes.js';
import { getLeadsGenerator } from '../../db/getLeadsGenerator.js';
import { S3MPUManager } from '../../services/S3MPUManager.js';
import { env } from '../../config/env.js';
import { randomUUID } from 'node:crypto';
import { getPresignedURL } from '../../utils/getPresignedURL.js';
import { sendEmail } from '../../utils/sendEmail.js';

const minChunkSize = mbToBytes(6);

export async function handler(_event: SQSEvent) {
  const fileKey = `${new Date().toISOString()}-${randomUUID()}.csv`
  const mpu = new S3MPUManager(env.REPORTS_BUCKET_NAME, fileKey);

  await mpu.start();

  try {
    const header = 'ID,Nome,E-mail,Cargo\n';
    let currentChunk = header;

    for await (const { Items: leads = [] } of getLeadsGenerator()) {
      currentChunk += leads.map(lead => (
        `${lead.id?.S},${lead.name?.S},${lead.email?.S},${lead.jobTitle?.S}\n`
      )).join('');

      const currentChunkSize = Buffer.byteLength(currentChunk, 'utf-8');

      if (currentChunkSize < minChunkSize) {
        continue;
      }

      await mpu.uploadPart(Buffer.from(currentChunk, 'utf-8'));

      currentChunk = '';
    }

    if (currentChunk) {
      await mpu.uploadPart(Buffer.from(currentChunk, 'utf-8'));
    }

    await mpu.complete();
  } catch {
    await mpu.abort();
  }

  const presignedUrl = await getPresignedURL({
    bucket: env.REPORTS_BUCKET_NAME,
    fileKey,
  });

  await sendEmail({
    from: 'Korz Group <onboarding@resend.dev>',
    to: ['lucaskorz10@gmail.com'],
    subject: 'O seu relatório já está pronto!',
    text: `Aqui está o seu relatório (a URL é válida por apenas 24h): ${presignedUrl}`,
    html: `
      <p>Seu relatório ficou pronto.</p>

      <a href="${presignedUrl}" target="_blank">
        Clique aqui para baixar
      </a>
    `,
  });
}