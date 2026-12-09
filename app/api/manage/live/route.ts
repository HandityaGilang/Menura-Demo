import { getUser, requireUser } from '@/lib/auth';
import { failure, HttpError } from '@/lib/http';
import { orderQueue } from '@/lib/manage';
import { stream } from '@/lib/stream';

export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  try {
    const initial = await requireUser();
    if (!initial.businessId || initial.business?.plan !== 'PRO' || !initial.business.ordering) throw new HttpError(403, 'Fitur pesanan belum aktif.');
    return stream(request, async () => {
      const user = await getUser();
      if (!user?.businessId || user.id !== initial.id || user.business?.plan !== 'PRO' || !user.business.ordering) throw new Error('Session ended');
      return orderQueue(user.businessId);
    });
  } catch (error) { return failure(error); }
}

