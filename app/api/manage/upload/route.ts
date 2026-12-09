import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { failure, HttpError, json, originCheck } from '@/lib/http';

export async function POST(request: Request) {
  let path: string | undefined;
  try {
    originCheck(request);
    const user = await requireUser();
    if (user.role !== 'OWNER' || !user.businessId) throw new HttpError(403, 'Hanya pemilik yang bisa mengunggah gambar.');
    const length = Number(request.headers.get('content-length'));
    if (!length || length > 5_400_000) throw new HttpError(413, 'Ukuran gambar maksimum 5 MB.');
    const file = (await request.formData()).get('image');
    if (!(file instanceof File) || file.size > 5_242_880) throw new HttpError(400, 'Pilih gambar dengan ukuran maksimum 5 MB.');
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 24_000_000 });
    let content: Buffer;
    try {
      const data = await image.metadata();
      const avif = data.format === 'heif' && data.compression === 'av1';
      if (!avif && !['jpeg', 'png', 'webp'].includes(data.format ?? '')) throw new Error('Unsupported image');
      content = await image.rotate().resize(1280, 1280, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
    } catch { throw new HttpError(400, 'Gunakan gambar JPEG, PNG, WebP, atau AVIF dengan dimensi yang valid.'); }
    const id = randomUUID();
    const root = resolve(process.env.UPLOAD_DIR || '.menura/uploads');
    await mkdir(root, { recursive: true });
    path = resolve(root, id + '.webp');
    await writeFile(path, content, { flag: 'wx' });
    await db.$transaction([
      db.media.create({ data: { id, businessId: user.businessId } }),
      db.audit.create({ data: { action: 'media.upload', actorId: user.id, businessId: user.businessId, target: id } })
    ]);
    return json({ url: '/media/' + id }, 201);
  } catch (error) {
    if (path) await unlink(path).catch(() => {});
    return failure(error);
  }
}

