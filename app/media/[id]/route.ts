import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { db } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { json } from '@/lib/http';

export const dynamic = 'force-dynamic';
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/.test(id)) return json({}, 404);
  const media = await db.media.findUnique({ where: { id },
    include: { business: { select: { active: true, logo: true, cover: true } } } });
  if (!media) return json({}, 404);
  const url = '/media/' + id;
  const used = media.business.active && (media.business.logo === url || media.business.cover === url ||
    await db.product.count({ where: { businessId: media.businessId, image: url, archived: false } }) > 0 ||
    await db.promotion.count({ where: { businessId: media.businessId, image: url, active: true } }) > 0);
  if (!used && (await getUser())?.businessId !== media.businessId) return json({}, 404);
  try {
    const bytes = await readFile(resolve(process.env.UPLOAD_DIR || '.menura/uploads', id + '.webp'));
    return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store' } });
  } catch { return json({}, 404); }
}

