import { BRAND } from "@/config/brand";
import { brandedEmail, escapeEmailHtml } from "./email";
import { formatNairaDecimal } from "./money";
import { sizeLabel } from "@/components/store/catalog";

export type OrderStatusEmailStatus = "processing" | "shipped" | "delivered" | "cancelled";

export type OrderStatusEmailInput = {
  to: string;
  customerName: string;
  orderNumber: string;
  status: OrderStatusEmailStatus;
  siteUrl: string;
  carrier?: string | null;
  trackingNumber?: string | null;
};

const copy: Record<OrderStatusEmailStatus, { subject: (n: string) => string; title: string; intro: string; body: string }> = {
  processing: {
    subject: (n) => `Your ${BRAND.name} order ${n} is being prepared`,
    title: "We are preparing your order.",
    intro: "Your order is now being made in our workroom.",
    body: "Every piece is made to order, so it takes 7 to 10 business days from payment to delivery. We will email you again when it has been sent.",
  },
  shipped: {
    subject: (n) => `Your ${BRAND.name} order ${n} is on its way`,
    title: "Your order is on its way.",
    intro: "Your pieces have left the workroom and are on their way to you.",
    body: "We will let you know once it has been delivered.",
  },
  delivered: {
    subject: (n) => `Your ${BRAND.name} order ${n} has been delivered`,
    title: "Your order has arrived.",
    intro: "Your order has been marked as delivered. We hope you love your pieces.",
    body: `If something does not fit right, we offer adjustments within 30 days. Message us on Instagram at ${BRAND.social.instagramHandle} and we will sort it out.`,
  },
  cancelled: {
    subject: (n) => `Your ${BRAND.name} order ${n} was cancelled`,
    title: "Your order was cancelled.",
    intro: "Your order has been cancelled.",
    body: `If you did not expect this, or have any questions, message us on Instagram at ${BRAND.social.instagramHandle}.`,
  },
};

/** Branded email telling a customer their order moved to a new status. */
export function orderStatusEmail(input: OrderStatusEmailInput) {
  const c = copy[input.status];
  const name = input.customerName || "there";
  const tracking = input.status === "shipped" && (input.carrier || input.trackingNumber)
    ? [input.carrier ? `Courier: ${input.carrier}` : "", input.trackingNumber ? `Tracking number: ${input.trackingNumber}` : ""].filter(Boolean)
    : [];
  const cta = input.status === "cancelled"
    ? { label: "Message us on Instagram", url: BRAND.social.instagram }
    : { label: "Visit the store", url: input.siteUrl };

  const text = [
    `Hello ${name},`,
    "",
    `${c.intro} (Order ${input.orderNumber})`,
    ...(tracking.length ? ["", ...tracking] : []),
    "",
    c.body,
    "",
    `${BRAND.name} · ${input.siteUrl}`,
  ].join("\n");

  const trackingHtml = tracking.length
    ? `<br><br>${tracking.map((line) => `<strong style="color:#171717">${escapeEmailHtml(line)}</strong>`).join("<br>")}`
    : "";

  return {
    to: input.to,
    subject: c.subject(input.orderNumber),
    text,
    html: brandedEmail({
      title: c.title,
      eyebrow: `Order ${escapeEmailHtml(input.orderNumber)}`,
      intro: `Hello ${escapeEmailHtml(name)}. ${escapeEmailHtml(c.intro)}`,
      body: `${escapeEmailHtml(c.body)}${trackingHtml}`,
      ctaLabel: cta.label,
      ctaUrl: cta.url,
    }),
  };
}

export type OrderConfirmationItem = {
  name: string;
  quantity: number;
  size: string | null;
  colour: string | null;
  totalPrice: string;
};

/** Branded receipt sent once, when a payment is confirmed. */
export function orderConfirmationEmail(input: { to: string; customerName: string; orderNumber: string; totalAmount: string; items: OrderConfirmationItem[]; siteUrl: string }) {
  const { ink } = BRAND.colors;
  const line = "#e4ded8";
  const muted = "#5e574f";
  const cell = `padding:12px 0;border-bottom:1px solid ${line}`;
  const head = `padding:10px 0;border-bottom:1px solid ${ink};font-size:11px;text-transform:uppercase;letter-spacing:1px`;
  const itemsText = input.items
    .map((item) => {
      const details = [item.colour ? `colour ${item.colour}` : "", item.size ? sizeLabel(item.size) : ""].filter(Boolean).join(", ");
      return `- ${item.name} × ${item.quantity}${details ? ` (${details})` : ""} — ${formatNairaDecimal(item.totalPrice)}`;
    })
    .join("\n");
  const itemsHtml = input.items
    .map((item) => `<tr><td style="${cell}"><strong style="color:${ink}">${escapeEmailHtml(item.name)}</strong>${item.colour ? `<br><span style="color:${muted};font-size:12px">Colour ${escapeEmailHtml(item.colour)}</span>` : ""}${item.size ? `<br><span style="color:${muted};font-size:12px">${escapeEmailHtml(sizeLabel(item.size))}</span>` : ""}</td><td style="${cell};text-align:center">${item.quantity}</td><td style="${cell};text-align:right;white-space:nowrap">${formatNairaDecimal(item.totalPrice)}</td></tr>`)
    .join("");
  const table = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:22px;border-collapse:collapse;font-size:14px;color:${ink}"><thead><tr><th align="left" style="${head}">Item</th><th align="center" style="${head}">Qty</th><th align="right" style="${head}">Price</th></tr></thead><tbody>${itemsHtml}</tbody><tfoot><tr><td colspan="2" style="padding:16px 0 0;font-weight:bold">Total paid</td><td align="right" style="padding:16px 0 0;font-weight:bold;white-space:nowrap">${formatNairaDecimal(input.totalAmount)}</td></tr></tfoot></table>`;
  return {
    to: input.to,
    subject: `Order ${input.orderNumber} confirmed — ${BRAND.name}`,
    text: `Hello ${input.customerName},\n\nThank you for your order ${input.orderNumber}. Your payment was confirmed.\n\nItems:\n${itemsText}\n\nTotal: ${formatNairaDecimal(input.totalAmount)}\n\nEvery piece is made to order and reaches you in 7 to 10 business days. We will email you when it is being made and again when it is on its way.`,
    html: brandedEmail({
      title: "Your order is confirmed.",
      eyebrow: `Order ${escapeEmailHtml(input.orderNumber)}`,
      intro: `Thank you, ${escapeEmailHtml(input.customerName)}. Your payment was confirmed and your pieces will now be made for you.`,
      body: table,
      ctaLabel: "Visit the store",
      ctaUrl: input.siteUrl,
      expiry: "Every piece is made to order and reaches you in 7 to 10 business days. We will email you when it is being made and again when it is on its way.",
    }),
  };
}

/** Branded staff invitation. */
export function staffInvitationEmail(to: string, acceptUrl: string) {
  return {
    to,
    subject: `You have been invited to the ${BRAND.name} store manager`,
    text: `You have been invited to help run ${BRAND.name}. Accept your invitation: ${acceptUrl}\n\nThis link expires in seven days.`,
    html: brandedEmail({
      title: "You are invited.",
      eyebrow: "Store manager",
      intro: `You have been invited to help run ${escapeEmailHtml(BRAND.name)}: products, stock and customer orders.`,
      ctaLabel: "Accept invitation",
      ctaUrl: acceptUrl,
      expiry: "This link expires in seven days. If you were not expecting it, you can ignore this email.",
    }),
  };
}
