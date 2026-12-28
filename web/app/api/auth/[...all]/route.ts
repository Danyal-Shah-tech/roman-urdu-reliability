import { toNextJsHandler } from 'better-auth/next-js';

import { auth } from '@/lib/server/auth';
import { accountsReady } from '@/lib/server/db';

const handler = toNextJsHandler(auth);
const off = () => Response.json({ message: 'Accounts are switched off on this copy of Teesra.' }, { status: 503 });

export const GET = accountsReady ? handler.GET : off;
export const POST = accountsReady ? handler.POST : off;
