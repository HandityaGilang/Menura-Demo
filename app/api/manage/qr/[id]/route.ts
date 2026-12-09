import QRCode from 'qrcode';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { failure, HttpError, privateHeaders } from '@/lib/http';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    if (user.role !== 'OWNER' || !user.businessId || !user.business) throw new HttpError(403, 'Anda tidak memiliki akses ke QR meja.');
    const { id } = await params;
    const table = await db.diningTable.findFirst({ where: { id, businessId: user.businessId } });
    if (!table) throw new HttpError(404, 'Meja tidak ditemukan.');
    const url = new URL('/q/' + table.token, process.env.APP_ORIGIN || request.url);
    const qr = await QRCode.toDataURL(url.href, { width: 444, margin: 2, errorCorrectionLevel: 'M' });
    const template = await readFile(resolve('public/assets/print/qr-stand.svg'), 'utf8');
    const label = table.label.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    const stand = template.replace('</svg>', '<image href="' + qr + '" x="60" y="132" width="220" height="220"/>' +
      '<text x="170" y="475" text-anchor="middle" font-family="system-ui" fill="#34261f" font-size="15">MEJA ' + label + '</text></svg>');
    const download = new URL(request.url).searchParams.has('download');
    return new Response(stand, { headers: { ...privateHeaders, 'Content-Type': 'image/svg+xml',
      ...(download ? { 'Content-Disposition': 'attachment; filename="menura-meja-' + table.id + '.svg"' } : {}) } });
  } catch (error) { return failure(error); }
}

