import { NextRequest, NextResponse } from "next/server";

const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const cache = new Map<string, { lat: number; lon: number; label: string }>();

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q) return NextResponse.json({ error: "missing_query" }, { status: 400 });

  const key = q.toLowerCase();
  const cached = cache.get(key);
  if (cached) return NextResponse.json(cached);

  try {
    const url = `${NOMINATIM}?q=${encodeURIComponent(q)}&format=jsonv2&limit=1&countrycodes=mx`;
    const res = await fetch(url, {
      headers: { "User-Agent": "HigiensecRoutePlanner/1.0 (demo app)" },
    });
    if (!res.ok) return NextResponse.json({ error: "upstream" }, { status: 502 });

    const data = (await res.json()) as { lat: string; lon: string; display_name: string }[];
    if (!Array.isArray(data) || data.length === 0) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    const hit = {
      lat: parseFloat(data[0].lat),
      lon: parseFloat(data[0].lon),
      label: data[0].display_name,
    };
    cache.set(key, hit);
    return NextResponse.json(hit);
  } catch {
    return NextResponse.json({ error: "upstream" }, { status: 502 });
  }
}
