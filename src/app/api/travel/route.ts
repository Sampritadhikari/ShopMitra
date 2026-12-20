import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { dispatchOrderNotifications } from "@/lib/notifications";
import { verifyPaymentVerificationProof } from "@/lib/payment";
import { assertSameOrigin, checkRateLimit, getClientIp, logSecurityAudit, sanitizeText } from "@/lib/security";

interface TravelRouteRow {
  id: number;
  code: string;
  origin: string;
  destination: string;
  airline: string;
  departure_time: string;
  arrival_time: string;
  cabin: string;
  price_inr: number;
  discount_text: string;
  seats_left: number;
  active: number;
}

export async function GET(req: NextRequest) {
  const origin = sanitizeText(req.nextUrl.searchParams.get("origin"), 60).toLowerCase();
  const destination = sanitizeText(req.nextUrl.searchParams.get("destination"), 60).toLowerCase();
  const cabin = sanitizeText(req.nextUrl.searchParams.get("cabin"), 40).toLowerCase();

  const db = getDb();
  const allRoutes = db
    .prepare("SELECT * FROM travel_routes WHERE active = 1 ORDER BY price_inr ASC, id ASC")
    .all() as unknown as TravelRouteRow[];

  const routes = allRoutes
    .filter((r) => {
      if (origin && !r.origin.toLowerCase().includes(origin)) return false;
      if (destination && !r.destination.toLowerCase().includes(destination)) return false;
      if (cabin && cabin !== "all" && !r.cabin.toLowerCase().includes(cabin)) return false;
      return true;
    })
    .map((r) => ({ ...r }));

  const user = await getSessionUser();
  let bookings: Record<string, unknown>[] = [];
  if (user) {
    bookings = db
      .prepare(
        `SELECT tb.*, tr.code AS flight_code, tr.origin, tr.destination, tr.airline, tr.departure_time, tr.arrival_time, tr.cabin
         FROM travel_bookings tb
         JOIN travel_routes tr ON tr.id = tb.route_id
         WHERE tb.user_id = ?
         ORDER BY tb.created_at DESC, tb.id DESC`
      )
      .all(user.id)
      .map((r) => ({ ...(r as Record<string, unknown>) }));
  }

  return NextResponse.json({
    ok: true,
    routes,
    bookings,
    totalActiveRoutes: allRoutes.length,
  });
}

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-origin request rejected" }, { status: 403 });
  }
  const ip = getClientIp(req);
  const rl = checkRateLimit(`travel:book:${ip}`, 12, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many booking requests. Please wait." }, { status: 429 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in to book flights and generate a confirmed PNR." }, { status: 401 });
  }

  const body = await req.json();
  const routeId = Number(body.routeId);
  const travellerName = sanitizeText(body.travellerName || user.name, 80);
  const travellerCount = Math.min(6, Math.max(1, Math.floor(Number(body.travellerCount) || 1)));
  const gatewayOrderId = sanitizeText(body.gatewayOrderId, 80);
  const gatewayPaymentId = sanitizeText(body.gatewayPaymentId, 80);
  const verificationProof = sanitizeText(body.verificationProof, 1024);

  if (!routeId || travellerName.length < 2) {
    return NextResponse.json({ error: "Valid route and traveller name are required." }, { status: 400 });
  }
  if (!gatewayOrderId || !gatewayPaymentId) {
    return NextResponse.json({ error: "Completed payment gateway authorization is required." }, { status: 402 });
  }

  const db = getDb();
  let pnr = "";
  let totalInr = 0;
  let routeDetails: TravelRouteRow | undefined;

  try {
    db.exec("BEGIN IMMEDIATE;");

    const route = db
      .prepare("SELECT * FROM travel_routes WHERE id = ? AND active = 1")
      .get(routeId) as TravelRouteRow | undefined;
    if (!route) {
      db.exec("ROLLBACK;");
      return NextResponse.json({ error: "Selected flight route is no longer available." }, { status: 404 });
    }
    routeDetails = { ...route };
    if (route.seats_left < travellerCount) {
      db.exec("ROLLBACK;");
      return NextResponse.json({ error: `Only ${route.seats_left} seats remaining on ${route.code}.` }, { status: 409 });
    }

    totalInr = route.price_inr * travellerCount;

    const tx = db
      .prepare(
        "SELECT id, amount_inr, status, order_number, gateway_payment_id FROM payment_transactions WHERE gateway_order_id = ? AND user_id = ?"
      )
      .get(gatewayOrderId, user.id) as
      | { id: number; amount_inr: number; status: string; order_number: string; gateway_payment_id: string }
      | undefined;

    let txIdToLink: number | null = tx?.id ?? null;

    if (tx) {
      if (tx.status !== "CAPTURED" || tx.gateway_payment_id !== gatewayPaymentId || tx.order_number) {
        db.exec("ROLLBACK;");
        return NextResponse.json(
          { error: "Payment transaction could not be verified or was already consumed." },
          { status: 402 }
        );
      }
      if (tx.amount_inr !== totalInr) {
        db.exec("ROLLBACK;");
        return NextResponse.json(
          { error: `Payment amount mismatch (expected ₹${totalInr}, got ₹${tx.amount_inr}).` },
          { status: 400 }
        );
      }
    } else {
      const proofMeta = verifyPaymentVerificationProof(
        verificationProof,
        gatewayOrderId,
        gatewayPaymentId,
        user.id,
        totalInr
      );
      if (!proofMeta) {
        db.exec("ROLLBACK;");
        return NextResponse.json(
          { error: "Payment transaction could not be verified or was already consumed." },
          { status: 402 }
        );
      }
      const insTx = db
        .prepare(
          `INSERT INTO payment_transactions (gateway_order_id, gateway_payment_id, provider, user_id, amount_inr, currency, method, status, order_number, metadata_json)
           VALUES (?, ?, ?, ?, ?, 'INR', ?, 'CAPTURED', '', ?)`
        )
        .run(gatewayOrderId, gatewayPaymentId, proofMeta.provider, user.id, totalInr, proofMeta.method, JSON.stringify({ crossLambda: true }));
      txIdToLink = Number(insTx.lastInsertRowid);
    }

    pnr = `SMFLT${crypto.randomInt(10000, 99999)}`;

    const upd = db
      .prepare("UPDATE travel_routes SET seats_left = seats_left - ? WHERE id = ? AND seats_left >= ?")
      .run(travellerCount, routeId, travellerCount);
    if (Number(upd.changes) !== 1) {
      db.exec("ROLLBACK;");
      return NextResponse.json({ error: "Seat allocation conflict, please retry." }, { status: 409 });
    }

    db.prepare(
      `INSERT INTO travel_bookings (pnr, user_id, route_id, traveller_name, traveller_count, total_inr, payment_ref, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'CONFIRMED')`
    ).run(pnr, user.id, routeId, travellerName, travellerCount, totalInr, gatewayPaymentId);

    if (txIdToLink !== null) {
      db.prepare(
        "UPDATE payment_transactions SET order_number = ?, updated_at = datetime('now') WHERE id = ?"
      ).run(pnr, txIdToLink);
    }

    db.exec("COMMIT;");
  } catch (err) {
    try {
      db.exec("ROLLBACK;");
    } catch {
      /* ignore */
    }
    const msg = err instanceof Error ? err.message : "Flight booking failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  logSecurityAudit("TRAVEL_BOOKED", user.id, pnr, ip, `routeId=${routeId};pax=${travellerCount};total=${totalInr}`);

  let notifications: Awaited<ReturnType<typeof dispatchOrderNotifications>> = [];
  if (routeDetails) {
    try {
      notifications = await dispatchOrderNotifications({
        userId: user.id,
        customerName: travellerName,
        email: user.email,
        phone: user.phone,
        orderNumber: pnr,
        awbNumber: routeDetails.code,
        eventTitle: "Flight E-Ticket Confirmed",
        totalAmount: totalInr,
        paymentMethod: "UPI / Gateway",
        paymentStatus: "PAID",
        paymentRef: gatewayPaymentId,
        estimatedDelivery: `${routeDetails.departure_time} – ${routeDetails.arrival_time}`,
        deliveryAddressSummary: `${routeDetails.origin} → ${routeDetails.destination} (${routeDetails.cabin})`,
        items: [
          {
            title: `${routeDetails.airline} ${routeDetails.code}: ${routeDetails.origin} → ${routeDetails.destination}`,
            variant: routeDetails.cabin,
            quantity: travellerCount,
            unit_price: routeDetails.price_inr,
          },
        ],
        baseUrl: req.nextUrl.origin,
      });
    } catch {
      /* non-blocking */
    }
  }

  return NextResponse.json({
    ok: true,
    notifications,
    booking: { pnr, totalInr, travellerName, travellerCount, paymentRef: gatewayPaymentId, status: "CONFIRMED" },
  });
}
