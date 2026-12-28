import 'server-only';

export const problem = (message: string, status: number) => Response.json({ message }, { status });

/** The JSON someone sent, or null if it isn't JSON or is too long to be ours. */
export async function sent(request: Request, most: number): Promise<unknown> {
  const text = await request.text();
  if (text.length > most) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
