import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { db } from './db';
import { HttpError } from './http';

const derive = promisify(scrypt);
const name = 'menura_session';
const secure = () => process.env.APP_ORIGIN?.startsWith('https://') ?? process.env.NODE_ENV === 'production';
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export const token = () => randomBytes(24).toString('base64url');

export async function hashPassword(value: string) {
  const salt = randomBytes(16).toString('hex');
  const key = await derive(value, salt, 64) as Buffer;
  return salt + ':' + key.toString('hex');
}

export async function passwordMatches(value: string, encoded?: string) {
  const [salt, expected] = (encoded || ('0'.repeat(32) + ':' + '0'.repeat(128))).split(':');
  const key = await derive(value, salt, 64) as Buffer;
  return timingSafeEqual(key, Buffer.from(expected, 'hex')) && Boolean(encoded);
}

export async function getUser() {
  const value = (await cookies()).get(name)?.value;
  if (!value || !/^[\w-]{32}$/.test(value)) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: digest(value) }, include: { user: { include: { business: true } } }
  });
  if (!session || session.expiresAt <= new Date() || !session.user.active ||
    (session.user.role !== 'ADMIN' && !session.user.business?.active)) return null;
  return session.user;
}

export async function requireUser() {
  const user = await getUser();
  if (!user) throw new HttpError(401, 'Silakan masuk kembali.');
  return user;
}

export async function newSession(userId: string) {
  await revokeSession();
  const value = token();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 12);
  await db.session.create({ data: { tokenHash: digest(value), userId, expiresAt } });
  (await cookies()).set(name, value, { httpOnly: true, secure: secure(), sameSite: 'lax', path: '/', expires: expiresAt });
}

export async function revokeSession() {
  const jar = await cookies();
  const value = jar.get(name)?.value;
  if (value) await db.session.deleteMany({ where: { tokenHash: digest(value) } });
  jar.delete(name);
}

export async function limitAttempt(key: string, maximum: number, minutes: number) {
  const now = new Date();
  const until = new Date(now.getTime() + minutes * 60_000);
  const [entry] = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "LoginAttempt" ("key", "count", "windowEnd") VALUES (${key}, 1, ${until})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "LoginAttempt"."windowEnd" <= ${now} THEN 1 ELSE "LoginAttempt"."count" + 1 END,
      "windowEnd" = CASE WHEN "LoginAttempt"."windowEnd" <= ${now} THEN ${until} ELSE "LoginAttempt"."windowEnd" END
    RETURNING "count"
  `;
  if (entry.count > maximum) throw new HttpError(429, 'Terlalu banyak percobaan. Coba lagi nanti.');
}

