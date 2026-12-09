import { z } from 'zod';
import { db } from '@/lib/db';
import { digest, limitAttempt, newSession, passwordMatches, revokeSession } from '@/lib/auth';
import { failure, HttpError, json, originCheck, readJson } from '@/lib/http';

const credentials = z.object({ email: z.email().max(150), password: z.string().min(1).max(128) });

export async function POST(request: Request) {
  try {
    originCheck(request);
    const { email, password } = credentials.parse(await readJson(request));
    const canonical = email.toLowerCase();
    const source = process.env.TRUST_CLOUDFLARE === 'true' ? request.headers.get('cf-connecting-ip') : null;
    const key = 'auth:' + digest(canonical);
    if (source) await limitAttempt('network:' + digest(source), 50, 15);
    await limitAttempt(key, 10, 15);
    const user = await db.user.findUnique({ where: { email: canonical }, include: { business: true } });
    if (!await passwordMatches(password, user?.password) || !user?.active ||
      (user.role !== 'ADMIN' && !user.business?.active)) throw new HttpError(401, 'Email atau kata sandi tidak sesuai.');
    await newSession(user.id);
    await db.loginAttempt.deleteMany({ where: { key } });
    return json({ ok: true });
  } catch (error) { return failure(error); }
}

export async function DELETE(request: Request) {
  try {
    originCheck(request);
    await revokeSession();
    return json({ ok: true });
  } catch (error) { return failure(error); }
}

