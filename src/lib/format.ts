export function formatINR(amount: number): string {
  const num = Math.round(Number(amount) || 0);
  return "₹" + num.toLocaleString("en-IN");
}

export function formatIndianCount(count: number): string {
  const num = Math.round(Number(count) || 0);
  return num.toLocaleString("en-IN");
}

export function formatDateIST(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTimeIST(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const DELIVERY_STEPS = [
  { key: "ORDER_PLACED", label: "Order Placed", short: "Placed" },
  { key: "CONFIRMED", label: "Seller Confirmed", short: "Confirmed" },
  { key: "PACKED", label: "Packed & Labelled", short: "Packed" },
  { key: "PICKED_UP", label: "Picked Up by MitraKart", short: "Picked Up" },
  { key: "IN_TRANSIT", label: "In Transit (Mother Hub)", short: "In Transit" },
  { key: "NEAREST_HUB", label: "Reached Nearest Hub", short: "Nearest Hub" },
  { key: "OUT_FOR_DELIVERY", label: "Out for Delivery", short: "Out for Delivery" },
  { key: "DELIVERED", label: "Delivered", short: "Delivered" },
] as const;

export type DeliveryStatusKey =
  | (typeof DELIVERY_STEPS)[number]["key"]
  | "CANCELLED"
  | "RETURN_REQUESTED"
  | "RETURN_PICKED_UP";
