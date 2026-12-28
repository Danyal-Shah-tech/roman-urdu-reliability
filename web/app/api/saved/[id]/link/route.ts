import { z } from 'zod';

import { currentUser } from '@/lib/server/auth';
import { problem, sent } from '@/lib/server/body';
import { fromThisSite } from '@/lib/server/same-origin';
import { setLink } from '@/lib/server/saved';

const body = z.strictObject({ on: z.boolean() });

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!fromThisSite(request)) return problem('Open Teesra and share it from there.', 403);
  const user = await currentUser();
  if (!user) return problem('Sign in first.', 401);
  const parsed = body.safeParse(await sent(request, 200));
  if (!parsed.success) return problem('That request wasn’t understood.', 400);
  const done = await setLink(user.id, (await params).id, parsed.data.on);
  return done ? Response.json(done) : problem('That decision is gone.', 404);
}
