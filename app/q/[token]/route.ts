import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { privateHeaders } from '@/lib/http';
import { trackingPattern } from '@/lib/tracking';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const table = trackingPattern.test(token) ? await db.diningTable.findFirst({
    where: { token, active: true, business: { active: true } },
    select: { business: { select: { slug: true } } }
  }) : null;
  if (!table) {
    return new Response('<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/assets/brand/qr-error.css"><title>QR meja tidak aktif | MENURA</title><main><img src="/assets/brand/mark.svg" width="52" height="52" alt="MENURA"><h1>QR meja tidak aktif</h1><p>Minta QR yang berlaku kepada staf kedai.</p><a href="/">Buka MENURA</a></main></html>', {
      status: 404, headers: { ...privateHeaders, 'Content-Type': 'text/html; charset=utf-8' }
    });
  }
  const url = new URL('/menu/' + table.business.slug, process.env.APP_ORIGIN || request.url);
  url.searchParams.set('meja', token);
  return NextResponse.redirect(url, { status: 307, headers: privateHeaders });
}

