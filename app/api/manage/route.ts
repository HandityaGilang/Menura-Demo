import { requireUser } from '@/lib/auth';
import { failure, json, originCheck, readJson } from '@/lib/http';
import { change, mutation, settings } from '@/lib/manage';

export async function GET() {
  try { return json(await settings(await requireUser())); }
  catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  try {
    originCheck(request);
    const user = await requireUser();
    return json(await change(user, mutation.parse(await readJson(request))));
  } catch (error) { return failure(error); }
}

