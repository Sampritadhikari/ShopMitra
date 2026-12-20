import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { createAddressProofToken, getSessionUser } from "@/lib/auth";
import { assertSameOrigin, sanitizeText } from "@/lib/security";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ addresses: [] });
  const db = getDb();
  const addresses = db
    .prepare("SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC")
    .all(user.id)
    .map((r) => {
      const plain = { ...(r as Record<string, unknown>) };
      return {
        ...plain,
        address_proof: createAddressProofToken(user.id, Number(plain.id), plain),
      };
    });
  return NextResponse.json({ addresses });
}

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const body = await req.json();

  const fullName = sanitizeText(body.full_name, 80);
  const phone = sanitizeText(body.phone, 15).replace(/\D/g, "");
  const pincode = sanitizeText(body.pincode, 10).replace(/\D/g, "");
  const locality = sanitizeText(body.locality, 80);
  const addressLine = sanitizeText(body.address_line, 240);
  const city = sanitizeText(body.city, 60);
  const state = sanitizeText(body.state, 60);
  const landmark = sanitizeText(body.landmark, 120);
  const addressType = body.address_type === "Work" ? "Work" : "Home";

  if (!fullName || !/^\d{10}$/.test(phone) || !/^\d{6}$/.test(pincode) || !addressLine || !city || !state) {
    return NextResponse.json(
      { error: "Please enter valid name, 10-digit mobile, 6-digit pincode, address, city & state." },
      { status: 400 }
    );
  }

  const db = getDb();
  db.prepare("UPDATE addresses SET is_default = 0 WHERE user_id = ?").run(user.id);
  const res = db
    .prepare(
      `INSERT INTO addresses (user_id, full_name, phone, pincode, locality, address_line, city, state, landmark, address_type, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(user.id, fullName, phone, pincode, locality || city, addressLine, city, state, landmark, addressType);

  const addressRaw = db.prepare("SELECT * FROM addresses WHERE id = ?").get(Number(res.lastInsertRowid)) as Record<string, unknown>;
  const address = {
    ...addressRaw,
    address_proof: createAddressProofToken(user.id, Number(addressRaw.id), addressRaw),
  };
  return NextResponse.json({ address }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const id = Number(req.nextUrl.searchParams.get("id"));
  const db = getDb();
  db.prepare("DELETE FROM addresses WHERE id = ? AND user_id = ?").run(id, user.id);
  return NextResponse.json({ ok: true });
}
