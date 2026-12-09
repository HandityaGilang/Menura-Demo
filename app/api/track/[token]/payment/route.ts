import { failure, HttpError, json, originCheck } from '@/lib/http';
import { confirmDemoPayment } from '@/lib/payments';
import { trackingPattern } from '@/lib/tracking';

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    originCheck(request);
    const { token } = await params;
    if (process.env.DEMO_MODE !== 'true' || !trackingPattern.test(token)) {
      throw new HttpError(404, 'Pembayaran demo tidak ditemukan.');
    }
    return json({ paymentSimulatedAt: await confirmDemoPayment(token) });
  } catch (error) { return failure(error); }
}
