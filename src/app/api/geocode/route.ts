import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/security";

const INDIAN_HUBS = [
  { city: "Kolkata", pincode: "700001", lat: 22.5726, lon: 88.3639 },
  { city: "Bengaluru", pincode: "560038", lat: 12.9716, lon: 77.5946 },
  { city: "Mumbai", pincode: "400051", lat: 19.076, lon: 72.8777 },
  { city: "New Delhi", pincode: "110001", lat: 28.6139, lon: 77.209 },
  { city: "Hyderabad", pincode: "500081", lat: 17.385, lon: 78.4867 },
  { city: "Pune", pincode: "411001", lat: 18.5204, lon: 73.8567 },
  { city: "Chennai", pincode: "600001", lat: 13.0827, lon: 80.2707 },
  { city: "Ahmedabad", pincode: "380001", lat: 23.0225, lon: 72.5714 },
  { city: "Jaipur", pincode: "302001", lat: 26.9124, lon: 75.7873 },
  { city: "Lucknow", pincode: "226001", lat: 26.8467, lon: 80.9462 },
  { city: "Patna", pincode: "800001", lat: 25.5941, lon: 85.1376 },
  { city: "Guwahati", pincode: "781001", lat: 26.1445, lon: 91.7362 },
  { city: "Bhubaneswar", pincode: "751001", lat: 20.2961, lon: 85.8245 },
  { city: "Kochi", pincode: "682001", lat: 9.9312, lon: 76.2673 },
  { city: "Chandigarh", pincode: "160017", lat: 30.7333, lon: 76.7794 },
  { city: "Indore", pincode: "452001", lat: 22.7196, lon: 75.8577 },
];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function nearestIndianHub(lat: number, lon: number) {
  let best = INDIAN_HUBS[0];
  let bestDist = Infinity;
  for (const h of INDIAN_HUBS) {
    const d = haversineKm(lat, lon, h.lat, h.lon);
    if (d < bestDist) {
      bestDist = d;
      best = h;
    }
  }
  return best;
}

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`geocode:${ip}`, 30, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Geocode rate limit exceeded" }, { status: 429 });
  }
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lon = Number(req.nextUrl.searchParams.get("lon"));

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
  }

  const fallback = nearestIndianHub(lat, lon);

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lon)}&addressdetails=1`;
    const res = await fetch(url, {
      headers: { "User-Agent": "ShopMitraGeocode/1.0 (https://localhost)" },
      signal: ctrl.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      const addr = data?.address || {};
      const city =
        addr.city ||
        addr.town ||
        addr.state_district ||
        addr.county ||
        addr.state ||
        fallback.city;
      const rawPin = String(addr.postcode || "").replace(/\D/g, "");
      const pincode = rawPin.length === 6 ? rawPin : fallback.pincode;
      const locality = addr.suburb || addr.neighbourhood || addr.road || "";

      return NextResponse.json({
        city,
        pincode,
        locality,
        source: "gps",
      });
    }
  } catch {
    /* fallback to nearest Indian metro hub */
  }

  return NextResponse.json({
    city: fallback.city,
    pincode: fallback.pincode,
    locality: "",
    source: "nearest_hub",
  });
}
