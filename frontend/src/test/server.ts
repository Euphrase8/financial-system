/** Answers `fetch` in tests. A handler returns the data, or a Response for anything special. */
type Handler = (body: unknown, url: URL) => unknown;

export const refuse = (status: number, message: string, fields: Record<string, string> = {}) =>
  Response.json({ error: { code: 'refused', message, fields } }, { status });

/** Keys look like "PATCH /me". A call without a handler fails the test. */
export function serve(handlers: Record<string, Handler>) {
  const calls: { key: string; body: unknown; url: URL }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (address: string, init: RequestInit = {}) => {
      const url = new URL(address, 'http://app.test');
      const key = `${init.method ?? 'GET'} ${url.pathname.replace('/api/v1', '')}`;
      const handler = handlers[key];
      if (!handler) throw new Error(`No handler for ${key}`);
      const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ key, body, url });
      const answer = await handler(body, url);
      if (answer instanceof Response) return answer;
      return answer === undefined ? new Response(null, { status: 204 }) : Response.json(answer);
    }),
  );
  return { calls, sent: (key: string) => calls.filter((call) => call.key === key).map((call) => call.body) };
}
