import 'server-only';

/** Browsers say where a request comes from. Changes are only taken from Teesra's own pages. */
export function fromThisSite(request: Request): boolean {
  const origin = request.headers.get('origin');
  return origin !== null && URL.canParse(origin) && new URL(origin).host === request.headers.get('host');
}
