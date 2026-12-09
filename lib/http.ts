import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' };

export function json<T>(data: T, status = 200) {
  return NextResponse.json(data, { status, headers: privateHeaders });
}

export function originCheck(request: Request) {
  const expected = new URL(process.env.APP_ORIGIN || request.url).origin;
  if (request.headers.get('origin') !== expected) throw new HttpError(403, 'Asal permintaan tidak diizinkan.');
}

export async function readJson(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new HttpError(415, 'Format data tidak didukung.');
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, 'Data permintaan kosong.');
  const decoder = new TextDecoder();
  let body = '';
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 64_000) {
      await reader.cancel();
      throw new HttpError(413, 'Data permintaan terlalu besar.');
    }
    body += decoder.decode(value, { stream: true });
  }
  try { return JSON.parse(body + decoder.decode()); }
  catch { throw new HttpError(400, 'Data permintaan tidak valid.'); }
}

export function failure(error: unknown) {
  if (error instanceof HttpError) return json({ error: error.message }, error.status);
  if (error instanceof ZodError) return json({ error: 'Periksa isian dan coba lagi.' }, 400);
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') return json({ error: 'Data dengan isian tersebut sudah ada.' }, 409);
    if (error.code === 'P2003') return json({ error: 'Data masih digunakan.' }, 409);
    if (error.code === 'P2025') return json({ error: 'Data tidak ditemukan.' }, 404);
    if (error.code === 'P2034') return json({ error: 'Data baru saja diperbarui. Coba lagi.' }, 409);
  }
  console.error(error);
  return json({ error: 'Terjadi kendala. Silakan coba lagi.' }, 500);
}

