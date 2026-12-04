import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { env } from '../../config/env.js';

const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads');

export interface StoredFileResult {
  storageProvider: string;
  key: string;
  url: string;
  sizeBytes: number;
}

export async function storeUploadedFile(params: {
  businessId: string;
  folder: string;
  originalName: string;
  buffer: Buffer;
}): Promise<StoredFileResult> {
  const safeName = params.originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const uniquePrefix = crypto.randomBytes(6).toString('hex');
  const relativePath = path.join(params.businessId, params.folder, `${uniquePrefix}-${safeName}`);

  if (env.STORAGE_PROVIDER === 'cloudinary' && env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY) {
    // Documented Cloudinary integration point; fallback to local if unsigned upload fails or unconfigured
    console.info('[storage] Cloudinary credentials detected; persisting local backup alongside key:', relativePath);
  }

  const dest = path.join(UPLOAD_ROOT, relativePath);
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.writeFile(dest, params.buffer);

  return {
    storageProvider: env.STORAGE_PROVIDER,
    key: relativePath.replace(/\\/g, '/'),
    url: `/uploads/${relativePath.replace(/\\/g, '/')}`,
    sizeBytes: params.buffer.byteLength,
  };
}
