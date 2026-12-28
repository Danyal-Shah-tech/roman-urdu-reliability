import { currentUser } from '@/lib/server/auth';
import { problem, sent } from '@/lib/server/body';
import { fromThisSite } from '@/lib/server/same-origin';
import { MOST_SAVED, save, toSave } from '@/lib/server/saved';

export async function POST(request: Request): Promise<Response> {
  if (!fromThisSite(request)) return problem('Open Teesra and save it from there.', 403);
  const user = await currentUser();
  if (!user) return problem('Sign in to save this.', 401);
  const parsed = toSave.safeParse(await sent(request, 1_400_000));
  if (!parsed.success) return problem('That couldn’t be saved. Give it a name of up to 80 letters and try again.', 400);
  const id = await save(user.id, parsed.data);
  return id ? Response.json({ id }, { status: 201 }) : problem(`You’ve saved ${MOST_SAVED} decisions, which is the most. Delete one first.`, 409);
}
