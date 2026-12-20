import nodemailer from "nodemailer";
import { getDb } from "./db";
import { sanitizeText } from "./security";

export interface NotificationDispatchRecord {
  id?: number;
  channel: "EMAIL" | "SMS";
  recipient: string;
  subject: string;
  body_text: string;
  body_html?: string;
  provider: string;
  status: "SENT" | "DISPATCH_LOGGED" | "FAILED";
  provider_message_id: string;
  error_message: string;
  created_at?: string;
}

export interface OrderNotificationPayload {
  userId: number;
  customerName: string;
  email?: string | null;
  phone?: string | null;
  orderId?: number | null;
  orderNumber: string;
  awbNumber?: string;
  eventTitle: string;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  paymentRef?: string;
  estimatedDelivery: string;
  deliveryAddressSummary: string;
  isOpenBox?: boolean;
  obdOtp?: string;
  items: Array<{ title: string; variant?: string; quantity: number; unit_price: number }>;
  baseUrl?: string;
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInrPlain(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

function normalizeIndianPhone(raw: unknown): string {
  const digits = sanitizeText(raw, 20).replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `+91${digits.slice(1)}`;
  return "";
}

function buildOrderEmailHtml(p: OrderNotificationPayload, trackUrl: string): string {
  const rowsHtml = p.items
    .map(
      (it) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;font-size:13px;color:#111827;">
          <strong>${escapeHtml(it.title)}</strong>
          ${it.variant ? `<br/><span style="color:#6b7280;font-size:12px;">${escapeHtml(it.variant)}</span>` : ""}
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:center;font-size:13px;">${it.quantity}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;font-size:13px;font-weight:700;">${escapeHtml(
          formatInrPlain(it.unit_price * it.quantity)
        )}</td>
      </tr>`
    )
    .join("");

  const obdBanner =
    p.isOpenBox && p.obdOtp
      ? `<div style="margin:16px 0;padding:14px;background:#ecfdf5;border:1px solid #6ee7b7;border-radius:6px;">
          <div style="font-weight:700;color:#064e3b;font-size:13px;">Open-Box Delivery Verification OTP: <span style="background:#ffffff;padding:2px 8px;border:1px solid #10b981;border-radius:4px;letter-spacing:3px;">${escapeHtml(
            p.obdOtp
          )}</span></div>
          <div style="font-size:12px;color:#065f46;margin-top:4px;">Share this OTP with your MitraKart Wishmaster ONLY after inspecting your product at delivery.</div>
        </div>`
      : "";

  return `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:620px;margin:0 auto;border:1px solid #e2e8e5;border-radius:8px;overflow:hidden;background:#ffffff;">
      <div style="background:#064e3b;color:#ffffff;padding:22px 24px;">
        <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;color:#e5c158;text-transform:uppercase;">ShopMitra Marketplace</div>
        <h1 style="margin:6px 0 0;font-size:20px;">${escapeHtml(p.eventTitle)}</h1>
        <p style="margin:6px 0 0;font-size:13px;color:#d1fae5;">Order ID: <strong>${escapeHtml(
          p.orderNumber
        )}</strong>${p.awbNumber ? ` • AWB: <strong>${escapeHtml(p.awbNumber)}</strong>` : ""}</p>
      </div>
      <div style="padding:22px 24px;color:#1f2937;font-size:13px;line-height:1.55;">
        <p style="margin-top:0;">Hi <strong>${escapeHtml(p.customerName)}</strong>,</p>
        <p>Thank you for shopping on ShopMitra. Here are your confirmed order details:</p>
        ${obdBanner}
        <table style="width:100%;border-collapse:collapse;margin:14px 0;">
          <thead>
            <tr style="background:#f7faf9;border-bottom:2px solid #d1e0da;">
              <th style="padding:8px;text-align:left;font-size:12px;color:#4b5563;">Item</th>
              <th style="padding:8px;text-align:center;font-size:12px;color:#4b5563;">Qty</th>
              <th style="padding:8px;text-align:right;font-size:12px;color:#4b5563;">Amount</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <div style="background:#f7faf9;padding:12px 14px;border-radius:6px;border:1px solid #dce7e2;">
          <div><strong>Total Amount:</strong> ${escapeHtml(formatInrPlain(p.totalAmount))} (${escapeHtml(
            p.paymentMethod
          )} • ${escapeHtml(p.paymentStatus)}${p.paymentRef ? ` • Ref: ${escapeHtml(p.paymentRef)}` : ""})</div>
          <div style="margin-top:4px;"><strong>Estimated Delivery:</strong> ${escapeHtml(p.estimatedDelivery)}</div>
          <div style="margin-top:4px;"><strong>Delivery To:</strong> ${escapeHtml(p.deliveryAddressSummary)}</div>
        </div>
        <div style="margin-top:18px;text-align:center;">
          <a href="${escapeHtml(
            trackUrl
          )}" style="display:inline-block;padding:11px 22px;background:#c68b28;color:#ffffff;text-decoration:none;border-radius:4px;font-weight:700;font-size:13px;">Track Live Shipment</a>
        </div>
      </div>
      <div style="background:#0b1a16;color:#9ca3af;padding:14px 24px;font-size:11px;text-align:center;">
        ShopMitra Retail Pvt Ltd • 24x7 Care: 1800-202-9898 • care@shopmitra.in
      </div>
    </div>
  `;
}

async function sendRealEmail(
  recipient: string,
  subject: string,
  text: string,
  html: string
): Promise<{ status: "SENT" | "DISPATCH_LOGGED" | "FAILED"; provider: string; msgId: string; error: string }> {
  const fromAddr = (process.env.EMAIL_FROM || process.env.SMTP_USER || "ShopMitra <orders@shopmitra.in>").trim();
  const resendKey = (process.env.RESEND_API_KEY || "").trim();

  if (resendKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ from: fromAddr, to: [recipient], subject, text, html }),
        signal: AbortSignal.timeout(6000),
      });
      const data = (await res.json()) as { id?: string; message?: string };
      if (res.ok && data.id) {
        return { status: "SENT", provider: "resend", msgId: data.id, error: "" };
      }
      return {
        status: "FAILED",
        provider: "resend",
        msgId: "",
        error: data.message || `Resend HTTP ${res.status}`,
      };
    } catch (err) {
      return {
        status: "FAILED",
        provider: "resend",
        msgId: "",
        error: err instanceof Error ? err.message : "Resend timeout",
      };
    }
  }

  const smtpHost = (process.env.SMTP_HOST || "").trim();
  const smtpUser = (process.env.SMTP_USER || "").trim();
  const smtpPass = (process.env.SMTP_PASS || "").trim();
  const smtpPort = Number(process.env.SMTP_PORT || "465");

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass },
        connectionTimeout: 5000,
        greetingTimeout: 5000,
        socketTimeout: 6000,
      });
      const info = await transporter.sendMail({
        from: fromAddr,
        to: recipient,
        subject,
        text,
        html,
      });
      return { status: "SENT", provider: "smtp", msgId: info.messageId || "", error: "" };
    } catch (err) {
      return {
        status: "FAILED",
        provider: "smtp",
        msgId: "",
        error: err instanceof Error ? err.message : "SMTP delivery failed",
      };
    }
  }

  return {
    status: "DISPATCH_LOGGED",
    provider: "shopmitra_inbox",
    msgId: `inbox_${Date.now()}`,
    error: "",
  };
}

async function sendRealSms(
  phoneE164: string,
  text: string
): Promise<{ status: "SENT" | "DISPATCH_LOGGED" | "FAILED"; provider: string; msgId: string; error: string }> {
  const fast2smsKey = (process.env.FAST2SMS_API_KEY || "").trim();
  if (fast2smsKey) {
    try {
      const num10 = phoneE164.replace(/^\+91/, "");
      const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: {
          authorization: fast2smsKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          route: "q",
          message: text,
          language: "english",
          flash: 0,
          numbers: num10,
        }),
        signal: AbortSignal.timeout(6000),
      });
      const data = (await res.json()) as { return?: boolean; request_id?: string; message?: string | string[] };
      if (res.ok && data.return) {
        return { status: "SENT", provider: "fast2sms", msgId: data.request_id || "", error: "" };
      }
      return {
        status: "FAILED",
        provider: "fast2sms",
        msgId: "",
        error: Array.isArray(data.message) ? data.message.join(", ") : String(data.message || `HTTP ${res.status}`),
      };
    } catch (err) {
      return {
        status: "FAILED",
        provider: "fast2sms",
        msgId: "",
        error: err instanceof Error ? err.message : "Fast2SMS error",
      };
    }
  }

  const twSid = (process.env.TWILIO_ACCOUNT_SID || "").trim();
  const twToken = (process.env.TWILIO_AUTH_TOKEN || "").trim();
  const twFrom = (process.env.TWILIO_FROM_NUMBER || "").trim();
  if (twSid && twToken && twFrom) {
    try {
      const auth = Buffer.from(`${twSid}:${twToken}`).toString("base64");
      const form = new URLSearchParams({ To: phoneE164, From: twFrom, Body: text });
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twSid}/Messages.json`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
        signal: AbortSignal.timeout(6000),
      });
      const data = (await res.json()) as { sid?: string; message?: string };
      if (res.ok && data.sid) {
        return { status: "SENT", provider: "twilio", msgId: data.sid, error: "" };
      }
      return {
        status: "FAILED",
        provider: "twilio",
        msgId: "",
        error: data.message || `Twilio HTTP ${res.status}`,
      };
    } catch (err) {
      return {
        status: "FAILED",
        provider: "twilio",
        msgId: "",
        error: err instanceof Error ? err.message : "Twilio error",
      };
    }
  }

  return {
    status: "DISPATCH_LOGGED",
    provider: "shopmitra_sms_log",
    msgId: `sms_${Date.now()}`,
    error: "",
  };
}

export async function dispatchOrderNotifications(
  payload: OrderNotificationPayload
): Promise<NotificationDispatchRecord[]> {
  const db = getDb();
  const results: NotificationDispatchRecord[] = [];
  const baseUrl = (payload.baseUrl || "https://shopmitra-lyart.vercel.app").replace(/\/$/, "");
  const trackUrl = `${baseUrl}/orders?track=${encodeURIComponent(payload.orderNumber)}`;

  const cleanEmail = sanitizeText(payload.email, 120).toLowerCase();
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ? cleanEmail : "";
  const validPhone = normalizeIndianPhone(payload.phone);

  const itemsText = payload.items
    .map((it) => `• ${it.title}${it.variant ? ` (${it.variant})` : ""} x${it.quantity} — ${formatInrPlain(it.unit_price * it.quantity)}`)
    .join("\n");

  const insertNotif = db.prepare(`
    INSERT INTO notifications (
      user_id, order_id, order_number, channel, recipient, subject,
      body_text, body_html, provider, status, provider_message_id, error_message
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  if (validEmail) {
    const subject = `ShopMitra ${payload.eventTitle}: #${payload.orderNumber}${
      payload.awbNumber ? ` (AWB ${payload.awbNumber})` : ""
    }`;
    const bodyText = [
      `Hi ${payload.customerName},`,
      ``,
      `${payload.eventTitle} for Order #${payload.orderNumber}.`,
      payload.awbNumber ? `AWB Tracking: ${payload.awbNumber}` : "",
      `Payment: ${payload.paymentMethod} (${payload.paymentStatus})${payload.paymentRef ? ` • Ref ${payload.paymentRef}` : ""}`,
      `Total: ${formatInrPlain(payload.totalAmount)}`,
      `Estimated Delivery: ${payload.estimatedDelivery}`,
      `Delivery Address: ${payload.deliveryAddressSummary}`,
      payload.isOpenBox && payload.obdOtp
        ? `Open-Box Delivery Security OTP: ${payload.obdOtp} (Share only after physical inspection)`
        : "",
      ``,
      `Items:`,
      itemsText,
      ``,
      `Track Order: ${trackUrl}`,
    ]
      .filter((line) => line !== "")
      .join("\n");

    const bodyHtml = buildOrderEmailHtml(payload, trackUrl);
    const sendRes = await sendRealEmail(validEmail, subject, bodyText, bodyHtml);
    const ins = insertNotif.run(
      payload.userId,
      payload.orderId ?? null,
      payload.orderNumber,
      "EMAIL",
      validEmail,
      subject,
      bodyText,
      bodyHtml,
      sendRes.provider,
      sendRes.status,
      sendRes.msgId,
      sendRes.error
    );
    results.push({
      id: Number(ins.lastInsertRowid),
      channel: "EMAIL",
      recipient: validEmail,
      subject,
      body_text: bodyText,
      body_html: bodyHtml,
      provider: sendRes.provider,
      status: sendRes.status,
      provider_message_id: sendRes.msgId,
      error_message: sendRes.error,
    });
  }

  if (validPhone) {
    const firstItem = payload.items[0]?.title?.slice(0, 42) || "ShopMitra Order";
    const moreText = payload.items.length > 1 ? ` +${payload.items.length - 1} more` : "";
    const smsText = `ShopMitra: ${payload.eventTitle} #${payload.orderNumber} (${firstItem}${moreText}), Total ${formatInrPlain(
      payload.totalAmount
    )} via ${payload.paymentMethod}.${
      payload.isOpenBox && payload.obdOtp ? ` OBD OTP: ${payload.obdOtp}.` : ""
    } ETA: ${payload.estimatedDelivery}. Track: ${trackUrl}`;

    const sendRes = await sendRealSms(validPhone, smsText);
    const ins = insertNotif.run(
      payload.userId,
      payload.orderId ?? null,
      payload.orderNumber,
      "SMS",
      validPhone,
      "",
      smsText,
      "",
      sendRes.provider,
      sendRes.status,
      sendRes.msgId,
      sendRes.error
    );
    results.push({
      id: Number(ins.lastInsertRowid),
      channel: "SMS",
      recipient: validPhone,
      subject: "",
      body_text: smsText,
      provider: sendRes.provider,
      status: sendRes.status,
      provider_message_id: sendRes.msgId,
      error_message: sendRes.error,
    });
  }

  return results;
}
