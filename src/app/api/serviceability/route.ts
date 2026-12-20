import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

interface CityHubRow {
  city: string;
  pincode: string;
  state: string;
  hub_name: string;
  delivery_days: number;
  cod_available: number;
  obd_available: number;
}

function resolveIndianZoneHub(pincode: string): {
  city: string;
  state: string;
  hubName: string;
  extraDays: number;
  obdAvailable: boolean;
} {
  const p2 = pincode.slice(0, 2);
  const p1 = pincode[0];

  if (p2 === "70" || p2 === "71") {
    return {
      city: "Kolkata Metro Region",
      state: "West Bengal",
      hubName: "Kolkata Salt Lake Sortation Hub (CCU-01)",
      extraDays: 0,
      obdAvailable: true,
    };
  }
  if (p1 === "7") {
    return {
      city: "East India Zone",
      state: "West Bengal / Odisha / NE",
      hubName: "Kolkata Eastern Mother Hub (CCU-01)",
      extraDays: 1,
      obdAvailable: true,
    };
  }
  if (p2 === "56") {
    return {
      city: "Bengaluru Urban",
      state: "Karnataka",
      hubName: "Bengaluru Mother Hub (BLR-01)",
      extraDays: 0,
      obdAvailable: true,
    };
  }
  if (p2 === "50" || p1 === "5") {
    return {
      city: "South-Central India",
      state: "Telangana / AP / Karnataka",
      hubName: "Hyderabad Shamshabad FC (HYD-01)",
      extraDays: 1,
      obdAvailable: true,
    };
  }
  if (p2 === "40" || p2 === "41") {
    return {
      city: p2 === "40" ? "Mumbai MMR" : "Pune Metro",
      state: "Maharashtra",
      hubName: p2 === "40" ? "Mumbai Bhiwandi Gateway (BOM-01)" : "Pune Chakan Sortation Hub (PNQ-01)",
      extraDays: 0,
      obdAvailable: true,
    };
  }
  if (p1 === "4" || p1 === "3") {
    return {
      city: p1 === "3" ? "Western India (Gujarat / Raj)" : "Central-West Zone",
      state: p1 === "3" ? "Gujarat / Rajasthan" : "Maharashtra / MP",
      hubName: p1 === "3" ? "Ahmedabad Sanand Hub (AMD-01)" : "Nagpur Central Cross-Dock (NAG-01)",
      extraDays: 1,
      obdAvailable: true,
    };
  }
  if (p2 === "11" || p2 === "12" || p2 === "20") {
    return {
      city: "Delhi NCR",
      state: "Delhi / Haryana / UP",
      hubName: "Delhi NCR Okhla Mother Hub (DEL-01)",
      extraDays: 0,
      obdAvailable: true,
    };
  }
  if (p1 === "1" || p1 === "2") {
    return {
      city: "North India Zone",
      state: "Punjab / UP / Uttarakhand",
      hubName: "Lucknow / NCR Linehaul Hub (DEL-02)",
      extraDays: 1,
      obdAvailable: true,
    };
  }
  if (p2 === "60" || p2 === "68") {
    return {
      city: p2 === "60" ? "Chennai Metro" : "Kochi Metro",
      state: p2 === "60" ? "Tamil Nadu" : "Kerala",
      hubName: p2 === "60" ? "Chennai Sriperumbudur Hub (MAA-01)" : "Kochi Kalamassery Gateway (COK-01)",
      extraDays: 0,
      obdAvailable: true,
    };
  }
  if (p1 === "8") {
    return {
      city: "Bihar & Jharkhand Zone",
      state: "Bihar / Jharkhand",
      hubName: "Patna Zero Mile Logistics Hub (PAT-01)",
      extraDays: 1,
      obdAvailable: true,
    };
  }
  return {
    city: "All-India Pin Zone",
    state: "India",
    hubName: "MitraKart National Linehaul Hub",
    extraDays: 1,
    obdAvailable: false,
  };
}

function formatDeliveryDate(daysFromNow: number): string {
  const target = new Date(Date.now() + daysFromNow * 86_400_000);
  if (daysFromNow <= 1) {
    return `Tomorrow, ${target.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`;
  }
  return target.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

export async function GET(req: NextRequest) {
  const pincode = (req.nextUrl.searchParams.get("pincode") || "").trim();
  const baseDaysParam = Math.min(7, Math.max(1, Number(req.nextUrl.searchParams.get("days")) || 2));

  if (!/^[1-9]\d{5}$/.test(pincode)) {
    return NextResponse.json(
      { ok: false, serviceable: false, error: "Please enter a valid 6-digit Indian pincode (first digit 1-9)." },
      { status: 400 }
    );
  }

  const db = getDb();
  const exact = db
    .prepare(
      "SELECT city, pincode, state, hub_name, delivery_days, cod_available, obd_available FROM service_cities WHERE pincode = ?"
    )
    .get(pincode) as CityHubRow | undefined;

  if (exact) {
    const totalDays = Math.max(1, Math.min(7, Math.max(exact.delivery_days, baseDaysParam)));
    return NextResponse.json({
      ok: true,
      serviceable: true,
      pincode: exact.pincode,
      city: exact.city,
      state: exact.state,
      hubName: exact.hub_name,
      deliveryDays: totalDays,
      estimatedDate: formatDeliveryDate(totalDays),
      codAvailable: Boolean(exact.cod_available),
      obdAvailable: Boolean(exact.obd_available),
    });
  }

  const zone = resolveIndianZoneHub(pincode);
  const totalDays = Math.max(1, Math.min(7, baseDaysParam + zone.extraDays));

  return NextResponse.json({
    ok: true,
    serviceable: true,
    pincode,
    city: zone.city,
    state: zone.state,
    hubName: zone.hubName,
    deliveryDays: totalDays,
    estimatedDate: formatDeliveryDate(totalDays),
    codAvailable: true,
    obdAvailable: zone.obdAvailable,
  });
}
