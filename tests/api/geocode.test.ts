// @vitest-environment node
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { NextRequest } from "next/server";

async function callGeocode(q: string | null) {
  const { GET } = await import("@/app/api/geocode/route");
  const url = q === null ? "http://localhost/api/geocode" : `http://localhost/api/geocode?q=${encodeURIComponent(q)}`;
  return GET(new NextRequest(url));
}

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

describe("GET /api/geocode", () => {
  it("returns 400 when q is missing", async () => {
    const res = await callGeocode(null);
    expect(res.status).toBe(400);
  });

  it("returns 404 when Nominatim has no match", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => [] }));
    const res = await callGeocode("nowhere at all");
    expect(res.status).toBe(404);
  });

  it("returns parsed coordinates on a hit", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [{ lat: "25.6519", lon: "-100.3841", display_name: "Río Sena 220, San Pedro" }],
      }),
    );
    const res = await callGeocode("Rio Sena 220");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ lat: 25.6519, lon: -100.3841, label: "Río Sena 220, San Pedro" });
  });

  it("caches repeated identical queries", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ lat: "25.65", lon: "-100.40", display_name: "X" }],
    });
    vi.stubGlobal("fetch", fetchMock);
    const { GET } = await import("@/app/api/geocode/route");
    await GET(new NextRequest("http://localhost/api/geocode?q=same"));
    await GET(new NextRequest("http://localhost/api/geocode?q=same"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns 502 when Nominatim errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    const res = await callGeocode("anything");
    expect(res.status).toBe(502);
  });
});
