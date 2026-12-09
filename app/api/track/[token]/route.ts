import { getOrder, trackingPattern } from '@/lib/tracking';
import { stream } from '@/lib/stream';
import { json } from '@/lib/http';

export const dynamic = 'force-dynamic';
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!trackingPattern.test(token) || !await getOrder(token)) return json({ error: 'Pesanan tidak ditemukan.' }, 404);
  return stream(request, () => getOrder(token));
}

