// Rate-limited, cached Nominatim reverse geocoding proxy complying with OpenStreetMap usage policy.

interface GeocodeCacheEntry {
  displayName: string;
  city?: string;
  suburb?: string;
  road?: string;
  expiresAt: number;
}

const cache = new Map<string, GeocodeCacheEntry>();
let lastRequestAt = 0;

export async function reverseGeocode(lat: number, lng: number): Promise<GeocodeCacheEntry | null> {
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached;
  }

  // Respect Nominatim ~1 request/second fair-use guideline.
  const now = Date.now();
  const waitMs = Math.max(0, 1100 - (now - lastRequestAt));
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  lastRequestAt = Date.now();

  const userAgent = process.env.NOMINATIM_USER_AGENT?.trim() || 'CivicLens-Pakistan/1.0';
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
    String(lat)
  )}&lon=${encodeURIComponent(String(lng))}&zoom=16&addressdetails=1`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': userAgent, Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      display_name?: string;
      address?: { city?: string; town?: string; suburb?: string; neighbourhood?: string; road?: string };
    };
    const entry: GeocodeCacheEntry = {
      displayName: data.display_name ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
      city: data.address?.city ?? data.address?.town,
      suburb: data.address?.suburb ?? data.address?.neighbourhood,
      road: data.address?.road,
      expiresAt: Date.now() + 24 * 60 * 60 * 1000,
    };
    cache.set(key, entry);
    return entry;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
