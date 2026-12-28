import { currentUser } from '@/lib/server/auth';
import { problem } from '@/lib/server/body';
import { fromThisSite } from '@/lib/server/same-origin';
import { drop } from '@/lib/server/saved';

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!fromThisSite(request)) return problem('Open Teesra and delete it from there.', 403);
  const user = await currentUser();
  if (!user) return problem('Sign in first.', 401);
  return (await drop(user.id, (await params).id)) ? new Response(null, { status: 204 }) : problem('It’s already gone.', 404);
}
