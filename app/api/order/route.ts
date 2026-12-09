import { failure, json, originCheck, readJson } from '@/lib/http';
import { createOrder, submitOrder } from '@/lib/orders';

export async function POST(request: Request) {
  try {
    originCheck(request);
    const order = await submitOrder(createOrder.parse(await readJson(request)));
    return json({ code: order.code, tracking: order.tracking }, 201);
  } catch (error) { return failure(error); }
}

