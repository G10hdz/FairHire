import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handler as netlify } from "../../../netlify/functions/analyze";
import vercel from "../../../api/analyze";
import { fakeReq, fakeRes } from "./vercel";

const headers = { "x-anthropic-key": "test-key" };
const valid = { jobDescription: "Backend", cvText: "Node" };

describe("Validación del análisis", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ content: [{ text: '{"fitScore":42}' }] }),
    }));
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it.each([
    { ...valid, cvText: ["Node"] },
    { ...valid, jobDescription: 123 },
    { ...valid, jobDescription: "   " },
    { ...valid, cvText: "a".repeat(10001) },
    { ...valid, jobDescription: "a".repeat(10001) },
    null,
  ])("rechaza entradas inválidas sin llamar al proveedor (caso %#)", async (body) => {
    const result = await netlify({ httpMethod: "POST", headers, body: JSON.stringify(body) });
    const res = fakeRes();
    vercel(fakeReq({ method: "POST", headers, body }), res);
    expect([result.statusCode, res.statusCode]).toEqual([400, 400]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("Netlify devuelve 400 al recibir JSON incompleto", async () => {
    const result = await netlify({ httpMethod: "POST", headers, body: "{" });
    expect(result.statusCode).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("acepta exactamente 10 000 caracteres por campo en ambas plataformas", async () => {
    const body = { jobDescription: "a".repeat(10000), cvText: "b".repeat(10000) };
    const result = await netlify({ httpMethod: "POST", headers, body: JSON.stringify(body) });
    const res = fakeRes();
    vercel(fakeReq({ method: "POST", headers, body }), res);
    expect(result.statusCode).toBe(200);
    await vi.waitFor(() => expect(res.statusCode).toBe(200));
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
