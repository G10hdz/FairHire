import type { VercelRequest, VercelResponse } from "@vercel/node";

export function fakeReq(req: Pick<VercelRequest, "method" | "headers"> & {
  body?: unknown;
  query?: VercelRequest["query"];
}) {
  return { query: {}, ...req } as VercelRequest;
}

export function fakeRes() {
  const headers: Record<string, string> = {};
  const res = {
    statusCode: 0,
    headers,
    status(code: number) { this.statusCode = code; return this; },
    setHeader(key: string, value: string) { headers[key] = value; return this; },
    json(body: unknown) { this.body = body; return this; },
    send(body: unknown) { this.body = body; return this; },
  } as VercelResponse & { headers: typeof headers; body?: unknown };
  return res;
}
